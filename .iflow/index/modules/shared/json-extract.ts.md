## Responsibility
Extracts and repairs the outermost JSON object from internal-LLM replies.

## Coupled files
None confirmed from excerpt.

## Contract
Exports `JsonRepair`, `DigObjectResult`, `digObjectDetailed`, `digObject`.

## Invariants
Pure strings, no runtime dependencies; repairs fences, prose, single quotes, trailing commas, truncation.