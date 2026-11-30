## Responsibility
Prompt template for plain-text analysis tasks that return one JSON object.
## Coupled files
Imported by `prompts/index.ts`; typed by `prompts/md.d.ts`.
## Contract
Plain-text template with `{{keys}}` and `{{sections}}`; forbids tools and file reads.
## Invariants
Output exactly one JSON object; no code fences, numbering, or explanation.