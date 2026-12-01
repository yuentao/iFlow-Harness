## Responsibility
Defines the follow-up plain-text analysis task prompt for one-shot JSON output.
## Coupled files
prompts/index.ts loads this template; prompts/followup-keys.md supplies output keys.
## Contract
Template forbids tools, file reads, and conversation answers; emits one JSON object with exact keys.
## Invariants
Placeholders {{keys}} and {{sections}} remain; model output has no markdown fences or extra text.