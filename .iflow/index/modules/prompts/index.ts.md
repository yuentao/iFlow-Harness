## Responsibility
Loads prompt templates and exports prompt constants.

## Coupled files
prompts/md.d.ts, prompts/system-prompt.md, prompts/followup.md

## Contract
Exports loadPrompt, USER_VISIBLE_PROMPT_TEMPLATES, USER_VISIBLE_LANGUAGE_RULE, and prompt constants.

## Invariants
Imports .md as text via prompts/md.d.ts; templates stored in a record.