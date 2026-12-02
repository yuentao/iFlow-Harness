## Responsibility
Serializes transcript blocks to Markdown or JSON and builds minimal unified diffs.

## Coupled files
Imports `redact` and `messages` modules; re-exports `redactSecrets`.

## Contract
Exports `unifiedFromOldNew`, `transcriptToMarkdown`, `transcriptToJson`.

## Invariants
Exported text passes `redactSecrets`; fences widen to preserve embedded code blocks.