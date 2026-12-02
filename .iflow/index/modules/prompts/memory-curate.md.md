## Responsibility
Prompt asking for genuinely duplicated memory facts to be found and merged into compressed replacements.
## Coupled files
`prompts/index.ts` imports it as prompt text.
## Contract
Placeholder `{{facts}}`. Output JSON with single key `merges`, each entry keep, absorb, merged and reason.
## Invariants
keep and absorb copied verbatim. merged introduces no new entity, path, command or version. Empty array when nothing merges.