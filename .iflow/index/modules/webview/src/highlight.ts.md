## Responsibility
Escapes HTML and renders fenced code blocks with highlight.js.
## Coupled files
Imports `highlight.js/lib/common`.
## Contract
Exports `escapeHtml` and `renderCodeBlock`.
## Invariants
Unknown languages render escaped with a language class; highlighter errors return false.