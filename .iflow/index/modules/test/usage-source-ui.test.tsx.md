## Responsibility
Frontend acceptance test for usage-source display in Composer chip.
## Coupled files
shared/messages, webview/src/components/Composer, webview/src/store, webview/src/i18n
## Contract
Verifies occupancy, cost and split prefixes plus tooltip source lines.
## Invariants
Missing sources render as unknown, never as authoritative.