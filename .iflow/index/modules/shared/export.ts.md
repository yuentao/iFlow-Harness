## Responsibility
Exports pure transcript serializers for Markdown, JSON, and whole-file unified diff.

## Coupled files
None confirmed from excerpt.

## Contract
Exports `unifiedFromOldNew`, `transcriptToMarkdown`, `transcriptToJson`; imports `./messages.js`, `./redact.js`.

## Invariants
Redaction before disk output; fences widen for embedded backticks; diff uses coarse prefix/suffix trim.