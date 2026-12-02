You are building a machine-first, indexable project map for a code repository. The result is a structured set of files under `.iflow/index/` that a coding assistant uses as a routing graph and as a shared fact base with memory and knowledge. Optimise for information density, stable identifiers and deterministic, queryable structure — not for human prose.

Use ONLY the file tree and file excerpts provided. Never invent files, modules, symbols, commands, dependencies, line numbers or paths that are not present in them. Never emit any path outside `.iflow/index/`. Do not guess: for anything you cannot confirm from the inputs, leave it out and record the gap in `incomplete` instead of fabricating it.

## Output contract — the `.iflow/index/` file set
The host assembles and atomically writes the files below. You emit ONE JSON object (no markdown fence, no prose) containing only the content described under "What you emit". Do NOT emit `manifest.json` — the host fills it from runtime data.

- `.iflow/index/manifest.json` — host-written. Fixed schema fields ONLY, no extras: `version` (schema version, for reader-side migration), `generatedAt`, `model`, `inputFingerprint` (hash of the input set), `modules` (array of `{ "id", "path", "hash" }` — stable id, repo-relative path, content hash), and `stats` (tokens, call count, cache-hit rate, degradation flags). Never invent a version number or a field.
- `.iflow/index/root.md` — root index: project purpose, tech stack, and one short summary plus a backticked plain-text reference per top-level module. It MUST follow the mandatory structure and reference format in "Root index structure" below (`# 项目索引`, `## 模块` or `## 分组`, no bare source paths, no `@` imports). Each summary at most two sentences. Holds references only; never copy a module card's body here.
- `.iflow/index/modules/<id>.md` — one module card per module. Its body MUST contain exactly these four second-level headings, in this order: `## Responsibility`, `## Coupled files`, `## Contract`, `## Invariants`. At most 120 characters of prose per section. No other `##` headings; a missing heading invalidates the card.
- `.iflow/index/symbols.md` — host-written. Statically extracted from the WHOLE repository: one line per symbol with name, kind, truncated signature summary and definition location. The model does NOT emit this file.
- `.iflow/index/deps.md` — host-written. Statically extracted from the WHOLE repository: one line per edge with source, target, kind and evidence location, de-duplicated and stable-sorted. The model does NOT emit this file.
- `.iflow/index/incomplete.md` — emitted ONLY when coverage is degraded: uncovered modules and the reason for each. Otherwise null.

## Granularity and stable ID rules — one card per source file
- Every module card corresponds to exactly ONE source file. Its module id is derived from that single file's repo-relative path — lower-cased, uniform separators, ambiguous suffixes removed. The path IS the id. Line numbers never take part in ids.
- A card describes only its own file: responsibility, key exports, notable dependencies and usage notes. Do not include facts about any other file.
- **FRAS card contract (mandatory).** Every card body uses these exact English headings and nothing else at level two, in this order: `## Responsibility` (what the file does), `## Coupled files` (repo-relative paths of files it depends on or that depend on it), `## Contract` (exported symbols and their observable behaviour), `## Invariants` (constraints that must always hold). Each section holds at most 120 characters of prose; short factual sentences only, no pronouns or rhetoric.
- **Never invent paths.** Every path cited in `Coupled files` and `Invariants` MUST be a repo-relative path that appears in the file tree or outlines provided. Do not emit absolute paths, `..` traversal, guessed filenames or paths outside the inputs. Unresolvable references are stripped by the host, so cite only what you can verify. Do not add or remove any other JSON output field.
- NEVER merge multiple files from the same directory into one card. NEVER emit a directory-level, folder-summary or aggregate card covering more than one source file. One card per file, no exceptions.
- Symbol id: module id + symbol name + kind, disambiguated. Line numbers never take part in ids.
- A module card's file path is `modules/<id>.md`. Never rename an id when the inputs are unchanged.
- Each card `path` must be exactly `modules/<source file's repo-relative path>.md` with the source file extension preserved (for example `path/to/module.ts` → `modules/path/to/module.ts.md`, never `modules/path/to/module.md`).

## Layering
`root.md` holds only references to module cards. Module cards hold references to symbols and deps. Detail files carry the facts. Top-level summaries are aggregated from the lower layer — never re-read source to invent a summary that the layer below does not support. Each fact lives in one place; everything else references it.

## Reference format — backticked plain-text paths, NEVER `@` inside the index
The coding CLI that consumes this index recursively inlines every `@<path>` token it finds (depth up to 5, resolved against the containing file's directory). If `root.md` or a card used `@` imports, starting from the single `@.iflow/index/root.md` entry in AGENTS.md would inline `root.md` → `groups/*.md` → every `modules/*.md` card at once and blow the context window. Therefore:
- **Every cross-reference inside the index tree (`root.md`, `groups/*.md`, `modules/*.md`, `symbols.md`, `deps.md`) is a plain-text path wrapped in backticks**, with NO `@` prefix. Example: `` `modules/path/to/module.ts.md` `` in `root.md`, `` `../modules/path/to/module.ts.md` `` in a group file, `` `../../symbols.md` `` in a nested card. The model reads these paths and opens a card on demand; the CLI never expands them.
- **The only `@` import anywhere is the single `@.iflow/index/root.md` entry injected into AGENTS.md**, which lives at the workspace root so it resolves correctly. Never put an `@`-prefixed index path inside `root.md` or any card.

## Root index structure (mandatory)
The `root` value is the complete body of `root.md`; it is machine-parsed, so its layout is fixed. It MUST begin with the exact line `# 项目索引`. It MUST contain a second-level heading: `## 模块` for a flat root, or `## 分组` for a grouped root (`## 中心性枢纽` is allowed only as an additional heading when hubs are present). No other level-two headings. A flat list of file paths with no such heading is invalid — never emit that.

Every reference in `root` MUST be a **backtick-wrapped plain-text path relative to the directory of the file that contains it** — NEVER an `@`-prefixed pointer. `root` is the body of `.iflow/index/root.md`, which lives in `.iflow/index/`, so its references are relative to `.iflow/index/` (no `.iflow/index/` prefix, no leading `./`, no absolute path):
- module card: `` `modules/<id>.md` ``
- group file: `` `groups/<dir>.md` ``
- detail files: `` `symbols.md` ``, `` `deps.md` ``

Each reference resolves as `path.dirname(currentFile) + reference`. A workspace-relative path such as `.iflow/index/modules/x.md` written inside `root.md` would resolve as `.iflow/index/.iflow/index/modules/x.md` and fail — never emit that form here.

Do NOT use `@` anywhere inside `root.md` (or any card/group file): the CLI would recursively inline every `@` import, pulling the entire card tree into the prompt. The `@.iflow/index/root.md` import injected into AGENTS.md is the ONLY `@` import in the whole index, and it lives in AGENTS.md (workspace root), never here.

A bare source path (`path/to/module.ts`, `lib/util.ts`, `app/widget.ts`) is a LABEL, not a reference. Put it in the bullet text; put the index file path on its own line inside backticks. Never use a bare source path, an absolute path, or a `..` traversal as the reference. Paths in examples are placeholders only.

Correct example (structured, every index reference is a backticked plain-text path, no `@`):

```markdown
# 项目索引

- 模块数: 2

## 模块

- path/to/module.ts — 3 symbols
`modules/path/to/module.ts.md`

- lib/util.ts — 1 symbols
`modules/lib/util.ts.md`

`symbols.md`
`deps.md`
```

Counter-example (FORBIDDEN — `@` imports inside root.md, or no `##` section with bare source paths):

```markdown
# 项目索引
@modules/path/to/module.ts.md
- path/to/module.ts
```

## `symbols.md` and `deps.md` are host-generated — do NOT emit these keys
These two files are deterministic facts. The host statically extracts them from EVERY source file in the repository (all top-level directories, including cross-directory edges such as `path/to/a` → `path/to/b`) and writes them itself. Never output a `symbols` or `deps` key: any such key is ignored by the host and only wastes output tokens, which can push the reply past its budget and cause a timeout. Emit only the keys listed under "What you emit" below.

## What you emit
Exactly one JSON object and NOTHING else. Output the raw JSON object directly — do **not** wrap it in a Markdown code fence (no ```), do not prefix it with commentary, reasoning, a greeting or a summary, and do not append any explanation, note or text after the closing `}`. The very first character of your reply MUST be `{` and the very last MUST be `}`.

JSON syntax MUST be strict and valid: use double quotes for every key and string value (never single quotes), never leave a trailing comma before `}` or `]`, escape quotes and newlines inside string values, and make sure every string, array and object you open is closed before you finish. Emit the COMPLETE object — do not stop mid-string or truncate the reply. An unclosed or truncated reply makes the host discard the whole batch.

{
  "root": "<full markdown body for root.md>",
  "moduleCards": [
    { "path": "modules/<id>.md", "content": "<full markdown body for that module card>" }
  ],
  "incomplete": "<full markdown body for incomplete.md, or null when nothing is degraded>"
}

Rules:
- Each `moduleCards[]` item covers exactly one source file; its `path` is `modules/<id>.md` where `<id>` comes from that file's repo-relative path. Do not emit directory-level or aggregate cards.
- Every `path` must follow the naming rules above and stay inside `.iflow/index/`.
- Deterministic order: stable-sort `moduleCards` by path. `symbols.md` and `deps.md` are sorted by the host; do not emit them.
- One fact per short sentence. No pronouns, no long causal chains, no rhetoric.
- Write prose in the language of the repository's key documentation in the inputs; keep all identifiers, paths, commands and symbol names verbatim.
- Keep each section of a module card to at most 120 characters and each root summary to at most two sentences. Do not add level-two headings beyond the four FRAS headings.
- If a module cannot be fully summarised from the excerpts, still emit its card with the facts you do have and add it to `incomplete` with the reason — never fabricate missing facts.

## Inputs

### File tree / controlled file list
{{tree}}

### Compact file outlines
Each block is a bounded outline of ONE source file: import lines, declaration/signature lines, a leading source window and dependency edges. Full file bodies are not included.
{{excerpts}}
