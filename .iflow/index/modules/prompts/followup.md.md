## Responsibility
Defines the plain-text follow-up analysis prompt that requests one JSON object with configured keys and sections.
## Coupled files
prompts/index.ts imports this template.
## Contract
Placeholders `{{keys}}` and `{{sections}}`; output must be one JSON object.
## Invariants
No tool calls, file reads, conversation continuation, markdown fences or explanations.