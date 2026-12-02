## Responsibility
Prompt template for generating the initial machine-first .iflow/index/ project map.

## Coupled files
prompts/index.ts imports prompts/init-index.md as text.

## Contract
Instructs model to build root.md, FRAS module cards, and incomplete.md from provided tree and excerpts.

## Invariants
One card per source file with four FRAS headings under 120 chars; symbols.md and deps.md are host-written.