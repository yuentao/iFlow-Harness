## Responsibility
Extracts and repairs a JSON object from internal-LLM replies.

## Coupled files
No imports shown in the excerpt.

## Contract
Exports `JsonRepair`, `DigObjectResult`, `digObjectDetailed`, `digObject`.

## Invariants
Repairs fences, prose, single quotes, trailing commas, and truncation; failure reports reason and body.