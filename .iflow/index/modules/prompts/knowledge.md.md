## Responsibility
Model-facing prompt for generating the project knowledge index from a repository digest.

## Coupled files
`prompts/index.ts`, `prompts/knowledge-incremental.md`

## Contract
Text imported as a string; rendered with a `digest` variable. Output is Markdown with fixed headings.

## Invariants
Body language follows the user's language. Unknown facts use `not confirmed from files`.