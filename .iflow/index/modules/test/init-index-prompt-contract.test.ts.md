## Responsibility
Verifies the `init-index` and `init-index-incremental` prompts keep the root structure, backticked reference format and host-generated symbols/deps statements.
## Coupled files
`prompts/index.js`
## Contract
`loadPrompt(name)` returns the prompt text; assertions use `toContain` and `toMatch` over `INIT_PROMPTS`.
## Invariants
Legacy `@modules/<id>.md`, `@groups/<dir>.md`, `@symbols.md` and `@deps.md` forms must be absent from both prompts.
