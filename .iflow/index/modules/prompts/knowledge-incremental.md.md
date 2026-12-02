## Responsibility
Model-facing prompt for updating the project knowledge index from a change summary and excerpts.

## Coupled files
`prompts/index.ts`, `prompts/knowledge.md`

## Contract
Text imported as a string; rendered with `previous`, `changes`, `tree` and `excerpts` variables. Output is full Markdown.

## Invariants
Fixed headings `# Project Knowledge Index` through `## Common Commands`. No whole-document code fence.