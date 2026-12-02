## Responsibility

Prompt template asks the model to explain or work on a selected code range with path, range, and code placeholders.

## Coupled files

Consumed by the extension prompt-loading flow; no specific caller is confirmed in the excerpt.

## Contract

Uses `{{path}}`, `{{range}}`, and `{{code}}` placeholders inside a fenced code block.

## Invariants

The template remains Markdown with the path/range header and code fence.