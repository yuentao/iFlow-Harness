## Responsibility
Prompt for finding semantically duplicate memory facts and proposing merge records.
## Coupled files
prompts/index.ts imports this template.
## Contract
Outputs one JSON object with a `merges` array; items have keep, absorb, merged and reason.
## Invariants
Keep and absorb must be verbatim; merged must not add entities, paths, commands, versions or digits.