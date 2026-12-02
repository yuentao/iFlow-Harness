## Responsibility
Prompt to update the project knowledge index from a change summary, tree and excerpts. Outputs full Markdown.
## Coupled files
`prompts/index.ts` loads it. Pairs with `prompts/knowledge.md` for initial generation.
## Contract
Placeholders `{{previous}}`, `{{changes}}`, `{{tree}}`, `{{excerpts}}`. Fixed five-section document structure.
## Invariants
Target 1500-2500 tokens. No whole-document code fence. Body written in the user's language.