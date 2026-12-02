## Responsibility
Narrow guard that Markdown code-copy labels flow through webview i18n instead of CJK literals.

## Coupled files
- `webview/src/components/Markdown.tsx`

## Contract
Reads `Markdown.tsx` as text. Regex-asserts `aria-label` and `textContent` assignments carry no CJK. Asserts labels come from `t()` calls.

## Invariants
Copy-button `aria-label` and `textContent` must be `t()` lookups. No CJK literal may appear in those two assignment shapes.