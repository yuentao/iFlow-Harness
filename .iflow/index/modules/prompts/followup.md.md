## Responsibility
Prompt template for plain-text follow-up analysis tasks that must return a single JSON object.

## Coupled files
Loaded as a template by `prompts/index.ts`.

## Contract
Placeholders `{{keys}}` and `{{sections}}`. Output is one JSON object holding exactly the requested keys.

## Invariants
No tool calls, no file reads, no continuation of the conversation. Keys are never renamed, added or omitted.
