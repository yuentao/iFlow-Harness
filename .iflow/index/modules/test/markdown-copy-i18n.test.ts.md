## Responsibility
Guards markdown code-copy labels in `Markdown.tsx` against CJK literals and requires webview `t()` lookups.

## Coupled files
`webview/src/components/Markdown.tsx`.

## Contract
Checks `aria-label` and `textContent` assignments for CJK; expects `t()` for copy, copied, and failed labels.

## Invariants
Those assignment shapes carry no CJK literal. Copy-button labels resolve through the webview dictionary.