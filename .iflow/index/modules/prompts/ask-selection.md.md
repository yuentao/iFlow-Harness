## Responsibility
Prompt template for the ask-selection flow, embedding selected code with file path and range.

## Coupled files
`src`, `prompts`

## Contract
Uses `{{path}}`, `{{range}}` and `{{code}}` placeholders substituted at runtime.

## Invariants
Fenced code block wraps `{{code}}`. Placeholder names are fixed.