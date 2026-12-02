## Responsibility
Vitest suite for shared/export.js. Covers redactSecrets, unifiedFromOldNew, transcriptToMarkdown and transcriptToJson.

## Coupled files
shared/export.js provides the tested functions. shared/messages.js supplies the Block and ToolBlock types. Runs under vitest.

## Contract
Exports no symbols. Defines a toolBlock helper plus one describe block per tested function.

## Invariants
sk- and sk-ant- shaped keys become «redacted». Short tokens and ordinary code pass through unchanged.
