## Responsibility
Checks user-visible prompt templates for a language constraint matching the canonical rule.

## Coupled files
Imports prompt index exports USER_VISIBLE_LANGUAGE_RULE, USER_VISIBLE_PROMPT_TEMPLATES, and loadPrompt.

## Contract
Asserts the canonical rule matches and each whitelisted template carries a language clause.

## Invariants
Machine-only templates stay excluded from the user-visible template whitelist.