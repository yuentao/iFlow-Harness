## Responsibility
Declares JSON output shapes for follow-up generation: session title, next-step candidates and long-term memory facts.

## Coupled files
Key shapes used by `prompts/followup-title.md`, `prompts/followup-next-steps.md` and `prompts/followup-memory.md`.

## Contract
`title` is a string, `nextSteps` a string array, `facts` items carry `text`, `scope`, `category`, `confidence`, `action`, `targetId`.

## Invariants
`action` omitted or `add` for new facts. `update` requires complete replacement `text` and the existing entry's `targetId`.
