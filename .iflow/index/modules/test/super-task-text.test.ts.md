## Responsibility
Parser tests for super task text blocks and inline formatting.
## Coupled files
webview/src/components/super-task-text
## Contract
Covers parseSuperTaskText, splitSuperTaskInlines and previewSuperTaskBlocks.
## Invariants
Blank lines split paragraphs; bullets/numbered/code parse; inline enumerations split; URLs safe; preview cuts by block.