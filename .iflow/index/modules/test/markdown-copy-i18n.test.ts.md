## Responsibility
Guards markdown code-copy button labels against CJK literals and requires t().

## Coupled files
`webview/src/components/Markdown.tsx`

## Contract
Scans aria-label/textContent assignments in Markdown.tsx for CJK; expects t() lookups.

## Invariants
Labels route through webview t() dictionary; no CJK literal in assignments.