## Responsibility
Reference fragment documenting the JSON key shapes for session title, next-step candidates and memory facts.

## Coupled files
Schemas apply to outputs of `prompts/followup-title.md`, `prompts/followup-next-steps.md` and `prompts/followup-memory.md`.

## Contract
Descriptive lines only: `"title"` string, `"nextSteps"` string array, `"facts"` array of objects with `text`, `scope`, `category`, `confidence`.

## Invariants
`scope` is `global|project`; `category` is `preference|convention|decision|gotcha|other`; `confidence` is a number from 0.0.
