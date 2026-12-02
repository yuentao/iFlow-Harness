## Responsibility
Model-facing prompt for merging semantically duplicated memory facts.

## Coupled files
`prompts/index.ts`

## Contract
Text imported as a string; rendered with a `facts` variable. Output has one key `merges`.

## Invariants
`keep` and `absorb` values must be copied verbatim. `merges: []` returned when nothing merges.