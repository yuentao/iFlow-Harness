## Responsibility
Model-facing template for followup plain-text analysis. Defines output object keys and sections with `{{keys}}` and `{{sections}}` placeholders.

## Coupled files
`prompts/index.ts`

## Contract
Text imported as a string; rendered via `renderPrompt` with `keys` and `sections` variables.

## Invariants
Demands a single JSON object reply with no fences and no tool calls.