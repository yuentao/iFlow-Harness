## Responsibility
Pure string utilities that salvage model answers from reasoning fields and strip thinking blocks.

## Coupled files
No local imports in the outline; safe for host and webview bundles.

## Contract
Exports `stripThinkingBlocks`, `extractJsonCandidate`, and `normalizeModelOutput`.

## Invariants
Unclosed thinking blocks are dropped to EOF. JSON extraction ignores braces inside strings.