## Responsibility
Checks that every user-visible prompt template carries the canonical language constraint.
## Coupled files
## Contract
Loads prompt templates and matches each against a language-constraint regex.
## Invariants
`USER_VISIBLE_LANGUAGE_RULE` matches the regex; machine-only templates are excluded.