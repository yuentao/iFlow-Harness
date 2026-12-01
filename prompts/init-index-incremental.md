You are maintaining a machine-first, indexable project map for a code repository. You receive the previous manifest, the change set, the current file tree and excerpts of the changed files. Update only what the changes affect. The host then merges your output into the existing `.iflow/index/` file set atomically.

Use ONLY the inputs provided. Never invent files, modules, symbols, commands, dependencies, line numbers or paths that are not present in them. Never emit any path outside `.iflow/index/`. Do not guess: record anything you cannot confirm in `incomplete` instead of fabricating it.

## Output contract — the `.iflow/index/` file set
The host writes `manifest.json` from runtime data (fixed schema fields ONLY: `version`, `generatedAt`, `model`, `inputFingerprint`, `modules` of `{ "id", "path", "hash" }`, and `stats`). Do NOT emit it, and never invent a version number or a field. The other files are `.iflow/index/root.md`, `.iflow/index/modules/<id>.md` (one card per source file), `.iflow/index/symbols.md` (one line per symbol: name, kind, truncated signature summary, definition location), `.iflow/index/deps.md` (one line per edge: source, target, kind, evidence location; de-duplicated, stable-sorted) and `.iflow/index/incomplete.md` (degraded modules and reasons).

## Incremental rule — zero diff is mandatory
- Granularity is one card per source file. Only FILES listed as added or modified in the change set may be re-summarised; emit exactly one card per changed/added FILE in `upsertCards`. NEVER re-emit a card for an unchanged FILE.
- **FRAS card contract (mandatory).** Every emitted card body MUST contain exactly these four second-level headings, in this order: `## Responsibility`, `## Coupled files`, `## Contract`, `## Invariants`. At most 120 characters of prose per section; no other `##` headings. A card missing any heading is rejected and replaced by a static card by the host, so never omit one. Do not add or remove any other JSON output field.
- **Never invent paths.** Every path cited in `Coupled files` and `Invariants` MUST be a repo-relative path present in the provided tree, manifest or outlines. No absolute paths, no `..` traversal, no guessed filenames, nothing outside the inputs. Unresolvable references are stripped by the host; cite only what you can verify.
- Every FILE listed as removed must have its card path added to `removePaths`.
- NEVER merge multiple files into one card and NEVER emit a directory-level or aggregate card. A card describes only its own file: responsibility, key exports, notable dependencies and usage notes.
- Files that are unchanged must be left byte-for-byte as they are. NEVER re-emit an unchanged card.
- For `root`, `symbols`, `deps` and `incomplete`: include a key ONLY when its content actually changes; OMIT the key otherwise so the host keeps the previous bytes verbatim. Re-emitting an unchanged file with even one different word breaks the zero-diff guarantee.
- A stable module id is the repo-relative path of the ONE source file the card covers, lower-cased with uniform separators and ambiguous suffixes removed; the path IS the id. A symbol id is module id + symbol name + kind. Line numbers never take part in ids. Copy ids/paths verbatim from the previous manifest; never rename an id for an unchanged module.
- Each card `path` must be exactly `modules/<source file's repo-relative path>.md` with the source file extension preserved (for example `src/mod16.ts` → `modules/src/mod16.ts.md`, never `modules/src/mod16.md`).

## Root index structure (mandatory when `root` is emitted)
When the module set changes and you emit `root`, its value is the complete body of `root.md`; it is machine-parsed. It MUST begin with the exact line `# 项目索引` and MUST contain a second-level heading: `## 模块` for a flat root or `## 分组` for a grouped root (`## 中心性枢纽` allowed only as an extra heading when hubs are present). No other level-two headings; never emit a bare flat list with no `##` section.

Every pointer MUST be an `@`-prefixed workspace-relative path inside `.iflow/index/`:
- module card: `@.iflow/index/modules/<id>.md`
- group file: `@.iflow/index/groups/<dir>.md`
- detail files: `@.iflow/index/symbols.md`, `@.iflow/index/deps.md`

A bare source path (`src/a.ts`, `shared/util.ts`, `webview/src/x.ts`) is a label, not a pointer — put it in the bullet text and the managed index file on its own `@` line. Never use a bare source path, an absolute path or a `..` traversal as a pointer.

Correct example:

```markdown
# 项目索引

- 模块数: 3

## 分组

- src — 2 个模块
@.iflow/index/groups/src.md

- shared — 1 个模块
@.iflow/index/groups/shared.md

@.iflow/index/symbols.md
@.iflow/index/deps.md
```

Counter-example (FORBIDDEN — no `##` section, bare paths as pointers):

```markdown
# 项目索引
- src/a.ts
- shared/util.ts
```

## `symbols` and `deps`: merge, never replace with a batch subset (mandatory)
This run reports only changed files, but `symbols` and `deps` are WHOLE-FILE bodies: whenever you include either key, its value MUST be the full merged content, not just the symbols/edges from the current batch. Start from the entries already recorded in the previous index (the modules in `{{manifest}}` plus any existing `symbols.md` / `deps.md` content present in the inputs), preserve every unchanged entry, then apply only the additions, updates and removals implied by `{{changes}}`. Dropping unchanged entries or emitting only the batch's symbols/edges destroys repository-wide coverage and is forbidden; if you cannot reproduce an unchanged entry, omit the key entirely so the host keeps the previous bytes.

`symbols` MUST span the entire repository, not just the changed top-level directory. `deps` MUST retain cross-top-level-directory edges from the previous index (for example `src/...` → `shared/...`, `webview/...` → `shared/...`) and add any new ones revealed by the change set; never reduce `deps` to within-directory edges only. De-duplicate and stable-sort both.

## What you emit
Exactly one JSON object and NOTHING else. Output the raw JSON object directly — do **not** wrap it in a Markdown code fence (no ```), do not prefix it with commentary, reasoning, a greeting or a summary, and do not append any explanation, note or text after the closing `}`. The very first character of your reply MUST be `{` and the very last MUST be `}`.

JSON syntax MUST be strict and valid: use double quotes for every key and string value (never single quotes), never leave a trailing comma before `}` or `]`, escape quotes and newlines inside string values, and make sure every string, array and object you open is closed before you finish. Emit the COMPLETE object — do not stop mid-string or truncate the reply. An unclosed or truncated reply makes the host discard the whole batch.

{
  "upsertCards": [
    { "path": "modules/<id>.md", "content": "<full markdown body for an added/modified module card>" }
  ],
  "removePaths": ["modules/<id>.md"],
  "root": "<full new markdown body for root.md — include ONLY if the module set changed>",
  "symbols": "<full new markdown body for symbols.md — include ONLY if symbols changed>",
  "deps": "<full new markdown body for deps.md — include ONLY if edges changed>",
  "incomplete": "<full new markdown body for incomplete.md, or null; include ONLY if degraded state changed>"
}

Rules:
- Each `upsertCards[]` item covers exactly one source file; its `path` is `modules/<id>.md` where `<id>` comes from that file's repo-relative path, and each entry in `removePaths` is the card path of one deleted FILE. Do not emit directory-level or aggregate cards.
- `root.md` holds pointers only (at most two sentences per module summary) and MUST follow the mandatory structure and pointer format above (`# 项目索引`, `## 模块` or `## 分组`, `@.iflow/index/` pointers only, never bare source paths). A module card uses the four FRAS headings with at most 120 characters of prose per section. Symbols have one entry per line, deps one edge per line, both stable-sorted; `symbols`/`deps` must merge prior entries and keep cross-top-level-directory edges.
- One fact per short sentence. No pronouns, no long causal chains, no rhetoric.
- Write prose in the language of the repository's key documentation in the inputs; keep all identifiers, paths, commands and symbol names verbatim.
- If an added/modified module cannot be fully summarised from the excerpts, emit its card with the facts you do have and mark it in `incomplete` — never fabricate missing facts.
- When nothing changed at all, emit `{"upsertCards":[],"removePaths":[]}` and omit every other key.

## Inputs

### Previous manifest
{{manifest}}

### Change set
{{changes}}

### Current file tree / controlled file list
{{tree}}

### Compact outlines of the batch's changed files
Each block is a bounded outline of ONE source file: import lines, declaration/signature lines, a leading source window and dependency edges. Full file bodies are not included. Only files named in the change set may appear in `upsertCards`.
{{excerpts}}
