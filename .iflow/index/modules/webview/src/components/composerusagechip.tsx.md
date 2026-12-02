## Responsibility
Session token usage chip with mini occupancy bar, hover tooltip breakdown, provenance labels and optional estimated cost.

## Coupled files
Reads primitive selectors from `webview/src/store` (`useChat`). Uses `formatCost` from `webview/src/format`, `t` from `webview/src/i18n`, and `UsageNumberSource`/`ModelMetadataSource` from `shared/messages`.

## Contract
Exports `SessionUsageChip()` with no props. Internal helpers: `useUsage`, `usageTooltip`, `usageBarTone`, `usageNumberLabel`, `modelMetadataLabel`, `usageNumberPrefix`, `costPrefix`, `capturedAtLabel`.

## Invariants
Usage is read as primitives so `postMessage` clones do not re-render this leaf. Occupancy percent is clamped to 100 and null when window is absent. Unknown source renders 来源未知, never authoritative.