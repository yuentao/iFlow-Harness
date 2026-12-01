## Responsibility
Narrow regression guard that the markdown code-copy button labels go through the webview t() dictionary.

## Coupled files
webview/src/components/Markdown.tsx

## Contract
Scans aria-label setAttribute and textContent assignments for CJK string literals in Markdown.tsx.

## Invariants
Labels 复制代码, 复制, 已复制 and 失败 must be looked up via t().