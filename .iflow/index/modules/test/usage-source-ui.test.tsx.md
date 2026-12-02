## Responsibility
Front-end acceptance tests for usage-source display in `SessionUsageChip`: estimate vs. exact labels on context bar, cost and token split.

## Coupled files
`shared/messages.ts`, `webview/src/components/Composer.tsx`, `webview/src/store.ts`, `webview/src/i18n.ts`

## Contract
Renders the chip via `createRoot`; asserts prefix characters (`≈`, `≥`, `?`) and tooltip source/link/time lines.

## Invariants
Mocks `webview/src/store` and `webview/src/i18n`. JSDOM environment. Missing data must render as unknown, never authoritative.