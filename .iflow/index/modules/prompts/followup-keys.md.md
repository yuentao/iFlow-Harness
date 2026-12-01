## Responsibility
Declares the JSON shape of follow-up output fields: title, nextSteps and memory facts.

## Coupled files
prompts/followup-title.md, prompts/followup-next-steps.md and prompts/followup-memory.md fill the fields described here.

## Contract
Keys: "title" string, "nextSteps" string array, "facts" array of {"text","scope","category","confidence"} objects.

## Invariants
scope is global|project. category is preference|convention|decision|gotcha|other. confidence is a 0.0 float.