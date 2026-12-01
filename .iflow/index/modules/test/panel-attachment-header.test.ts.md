## Responsibility
Contract tests for attachment-header recognition in CLI history.

## Coupled files
shared/session-state.js, shared/messages.js, prompts/index.js.

## Contract
Calls findCliHistoryCut with current and legacy attachment headers. Checks bare header and prefix cases.

## Invariants
Current and legacy attachment blocks are recognized. Header without file list is not an attachment block.