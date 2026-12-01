## Responsibility
Prompt for predicting three likely next user operations from conversation context.

## Coupled files
prompts/followup-keys.md

## Contract
Uses `{{user}}`, `{{assistant}}`, and `{{tools}}`; outputs short actionable candidates.

## Invariants
Candidates stay at most 20 characters and avoid destructive or dangerous commands.