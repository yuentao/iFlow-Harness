## Responsibility
Prompt template asking the model to rewrite the user's request more clearly while preserving meaning and language.

## Coupled files
None confirmed from inputs.

## Contract
Interpolates `{{request}}`. Output is only the rewritten request, with no tools, no quotes and no explanation.

## Invariants
Paths in the request are plain text to rewrite, never opened; the rewrite keeps the original language.
