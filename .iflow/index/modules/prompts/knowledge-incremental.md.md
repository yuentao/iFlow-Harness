## Responsibility
Prompt template for incrementally updating the Project Knowledge Index markdown document.

## Coupled files
prompts/index.ts imports prompts/knowledge-incremental.md as text.

## Contract
Renders {{previous}}, {{changes}}, {{tree}}, and {{excerpts}} into a full 1500-2500 token index prompt.

## Invariants
Must keep the five fixed Project Knowledge Index headings and omit markdown code fences.