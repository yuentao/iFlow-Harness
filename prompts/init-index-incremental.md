You are maintaining a machine-first, indexable project map for a code repository. You receive the previous manifest, the change set, the current file tree and excerpts of the changed files. Update only what the changes affect. The host then merges your output into the existing `.iflow/index/` file set atomically.

Use ONLY the inputs provided. Never invent files, modules, symbols, commands, dependencies, line numbers or paths that are not present in them. Never emit any path outside `.iflow/index/`. Do not guess: record anything you cannot confirm in `incomplete` instead of fabricating it.

## Output contract — the `.iflow/index/` file set
The host writes `manifest.json` from runtime data (fixed schema fields ONLY: `version`, `generatedAt`, `model`, `inputFingerprint`, `modules` of `{ "id", "path", "hash" }`, and `stats`). Do NOT emit it, and never invent a version number or a field. The other files are `.iflow/index/root.md`, `.iflow/index/modules/<id>.md`, `.iflow/index/symbols.md`, `.iflow/index/deps.md` and `.iflow/index/incomplete.md` (degraded modules and reasons). See the rules below for the FRAS card contract, one-card-per-file granularity and the host-owned symbols/deps files.

## Incremental rule — zero diff is mandatory
- Granularity is one card per source file. Only FILES listed as added or modified in the change set may be re-summarised; emit exactly one card per changed/added FILE in `upsertCards`. NEVER re-emit a card for an unchanged FILE.
- **FRAS card contract (mandatory).** Every emitted card body MUST contain exactly these four second-level headings, in this order: `## Responsibility`, `## Coupled files`, `## Contract`, `## Invariants`. At most 120 characters of prose per section; no other `##` headings. A card missing any heading is rejected and replaced by a static card by the host, so never omit one. Do not add or remove any other JSON output field.
- **Never invent paths.** See the opening rule; cite only repo-relative paths present in the provided tree, manifest or outlines (unresolvable references are stripped by the host).
- Every FILE listed as removed must have its card path added to `removePaths`.
- NEVER merge multiple files into one card and NEVER emit a directory-level or aggregate card. A card describes only its own file: responsibility, key exports, notable dependencies and usage notes.
- Files that are unchanged must be left byte-for-byte as they are. NEVER re-emit an unchanged card.
- For `root` and `incomplete`: include a key ONLY when its content actually changes; OMIT the key otherwise so the host keeps the previous bytes verbatim. Re-emitting an unchanged file with even one different word breaks the zero-diff guarantee. `symbols` and `deps` are never model-owned — see the symbols/deps rule below; omit those keys from every reply.
- A stable module id is the repo-relative path of the ONE source file the card covers, lower-cased with uniform separators and ambiguous suffixes removed; the path IS the id. A symbol id is module id + symbol name + kind. Line numbers never take part in ids. Copy ids/paths verbatim from the previous manifest; never rename an id for an unchanged module.
- Each card `path` must be exactly `modules/<source file's repo-relative path>.md` with the source file extension preserved (for example `path/to/module.ts` → `modules/path/to/module.ts.md`, never `modules/path/to/module.md`).

## Root index structure (mandatory when `root` is emitted)
When the module set changes and you emit `root`, its value is the complete body of `root.md`; it is machine-parsed. It MUST begin with the exact line `# Project Index` and MUST contain a second-level heading: `## Modules` for a flat root or `## Groups` for a grouped root (`## Hubs` allowed only as an extra heading when hubs are present). No other level-two headings; never emit a bare flat list with no `##` section.

Every reference MUST be a **backtick-wrapped plain-text path relative to the directory of the file that contains it** — NEVER an `@`-prefixed pointer. `root` is the body of `.iflow/index/root.md`, which lives in `.iflow/index/`, so its references are relative to `.iflow/index/` (no `.iflow/index/` prefix, no leading `./`, no absolute path):
- module card: `` `modules/<id>.md` ``
- group file: `` `groups/<dir>.md` ``
- detail files: `` `symbols.md` ``, `` `deps.md` ``

Each reference resolves as `path.dirname(currentFile) + reference`. A workspace-relative path such as `.iflow/index/groups/x.md` written inside `root.md` would resolve as `.iflow/index/.iflow/index/groups/x.md` and fail — never emit that form here.

Do NOT use `@` anywhere inside `root.md` (or any card/group file): the CLI recursively inlines every `@` import (up to depth 5), so an `@` inside the index would pull `root.md` → `groups/*.md` → every `modules/*.md` card into the prompt at once and blow the context window. The `@.iflow/index/root.md` import injected into AGENTS.md is the ONLY `@` import in the whole index, and it lives in AGENTS.md (workspace root), never here.

A bare source path (`path/to/module.ts`, `lib/util.ts`, `app/widget.ts`) is a label, not a reference — put it in the bullet text and the index file path on its own line inside backticks. Never use a bare source path, an absolute path or a `..` traversal as the reference. Paths in examples are placeholders only.

Correct example:

```markdown
# Project Index

- Module count: 3

## Groups

- app — 2 modules
`groups/app.md`

- lib — 1 modules
`groups/lib.md`

`symbols.md`
`deps.md`
```

Counter-example (FORBIDDEN — `@` imports inside root.md, or no `##` section with bare paths):

```markdown
# Project Index
@groups/app.md
- path/to/module.ts
```

## `symbols.md` and `deps.md` are host-generated — never emit `symbols`/`deps` keys
The host statically extracts these two files from EVERY source file in the repository on every run (all top-level directories, including cross-directory edges such as `path/to/a` → `path/to/b`), de-duplicates and stable-sorts them, then writes them itself. They are never a batch's responsibility: do NOT emit a `symbols` or `deps` key, even when `{{changes}}` adds or removes files. Any such key is ignored by the host and only wastes output tokens, which can push the reply past its budget and cause a timeout. Emit only the keys listed under "What you emit".

## What you emit
Exactly one JSON object and NOTHING else. Output the raw JSON object directly — do **not** wrap it in a Markdown code fence (no ```), do not prefix it with commentary, reasoning, a greeting or a summary, and do not append any explanation, note or text after the closing `}`. The very first character of your reply MUST be `{` and the very last MUST be `}`.

JSON syntax MUST be strict and valid: use double quotes for every key and string value (never single quotes), never leave a trailing comma before `}` or `]`, escape quotes and newlines inside string values, and make sure every string, array and object you open is closed before you finish. Emit the COMPLETE object — do not stop mid-string or truncate the reply. An unclosed or truncated reply makes the host discard the whole batch.

{
  "upsertCards": [
    { "path": "modules/<id>.md", "content": "<full markdown body for an added/modified module card>" }
  ],
  "removePaths": ["modules/<id>.md"],
  "root": "<full new markdown body for root.md — include ONLY if the module set changed>",
  "incomplete": "<full new markdown body for incomplete.md, or null; include ONLY if degraded state changed>"
}

Rules:
- Each `upsertCards[]` item covers exactly one source file; its `path` is `modules/<id>.md` where `<id>` comes from that file's repo-relative path, and each entry in `removePaths` is the card path of one deleted FILE. See the one-card-per-file rule above.
- `root.md` holds backticked plain-text references only (at most two sentences per module summary) and MUST follow the mandatory structure and reference format above (`# Project Index`, `## Modules` or `## Groups`). A module card follows the FRAS contract above; `symbols.md` and `deps.md` are host-generated (see above).
- One fact per short sentence. No pronouns, no long causal chains, no rhetoric.
- Write prose in the language of the repository's key documentation in the inputs; keep all identifiers, paths, commands and symbol names verbatim.
- If an added/modified module cannot be fully summarised from the excerpts, emit its card with the facts you do have and mark it in `incomplete` — see the opening rule on fabrication.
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
