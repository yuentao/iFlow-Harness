## Responsibility
Prompt template that proposes merges of genuinely semantically duplicated memory facts.

## Coupled files
Loaded as a template by `prompts/index.ts`.

## Contract
Placeholder `{{facts}}`. Output is one JSON object with a single `merges` key of keep/absorb/merged/reason entries.

## Invariants
`keep` and `absorb` copied verbatim. `absorb` is non-empty and never contains `keep`. No tool calls or file reads.
