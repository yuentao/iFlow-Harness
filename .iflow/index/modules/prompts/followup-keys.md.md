## Responsibility
Schema reference listing the JSON keys emitted by follow-up features: title, nextSteps, memory.

## Coupled files
`prompts/followup-title.md`, `prompts/followup-next-steps.md`, `prompts/followup-memory.md` — describe the same keys.

## Contract
Defines `title` string; `nextSteps` string array; `facts` array of {"text","scope","category","confidence"} objects.

## Invariants
`scope` is global or project. `category` is preference, convention, decision, gotcha or other. `confidence` is 0.0-based.