## Responsibility
Tests `shared/export.js`: secret redaction, unified diff building, and transcript export to Markdown and JSON.

## Coupled files
`shared/export.js`, `shared/messages.js`

## Contract
Covers `redactSecrets`, `unifiedFromOldNew`, `transcriptToMarkdown` (all block kinds, header) and `transcriptToJson` round-trip.

## Invariants
`sk-`/`sk-ant-` shaped keys become «redacted»; short tokens and ordinary code untouched. Diff trims identical prefix/suffix lines.
