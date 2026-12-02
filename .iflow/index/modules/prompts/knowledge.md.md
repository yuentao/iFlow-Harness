## Responsibility
Prompt for generating a project knowledge index so a coding assistant understands the project quickly later.
## Coupled files
`prompts/index.ts` loads it. `prompts/knowledge-incremental.md` refreshes it from changes.
## Contract
Placeholder `{{digest}}`. Fixed headings from `# Project Knowledge Index` through `## Common Commands`.
## Invariants
Target 1500-2500 tokens. No whole-document code fence. Unconfirmed facts marked "not confirmed from files".