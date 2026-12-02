## Responsibility
Plain-text follow-up analysis task template. Defines the exact-key JSON output contract for the model.
## Coupled files
`prompts/index.ts` imports it as text through `prompts/md.d.ts`.
## Contract
Placeholders `{{keys}}` and `{{sections}}`. Model returns one JSON object with exactly the listed keys.
## Invariants
No tool calls, file reads or conversation continuation. Output carries no markdown fences or numbering.