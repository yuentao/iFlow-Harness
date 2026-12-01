## Responsibility
Defines JSON field descriptions for follow-up session title, next steps, and memory candidates.
## Coupled files
No verified coupled files.
## Contract
Documents `title`, `nextSteps`, and `memory.facts` with string, string array, and object array shapes.
## Invariants
`memory.facts` entries carry `text`, `scope`, `category`, and `confidence`; `scope` is `global|project`.