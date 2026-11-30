## Responsibility
Renders session blocks and diffs into Markdown export text.

## Coupled files
Imports message and redaction helpers; re-exports `redactSecrets`.

## Contract
Exports `unifiedFromOldNew(path, oldText, newText): string`.

## Invariants
Redacts secrets in block text, paths, and sub-agent titles.