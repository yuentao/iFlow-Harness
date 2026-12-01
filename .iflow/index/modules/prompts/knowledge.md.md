## Responsibility
Prompt template for generating the initial Project Knowledge Index markdown document.

## Coupled files
prompts/index.ts imports prompts/knowledge.md as text.

## Contract
Substitutes {{digest}} to request a 1500-2500 token index with five fixed headings in user language.

## Invariants
Must not wrap output in code fences; unconfirmed facts must use "not confirmed from files".