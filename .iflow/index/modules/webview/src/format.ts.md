## Responsibility
Pure string projections for token counts, costs, timestamps and status/scope labels used across webview cards.

## Coupled files
`webview/src/i18n.ts`, `webview/src/format.ts`

## Contract
Exports `fmtTokens`, `formatCost`, `formatCostPrecise`, `formatTime`, `scopeLabel`, `assetKindLabel`, `diagnosticKindLabel`, `mcpStatusLabel`, `superStatusLabel`, `failureKindLabel`, `turnStatusLabel`.

## Invariants
Labels pass through `t()` with Chinese source keys kept verbatim; tidying a label silently misses the locale dictionary. `formatTime` returns an em dash for absent or invalid values.
