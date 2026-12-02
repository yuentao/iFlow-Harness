## Responsibility
Verifies the unified `InitIndexCard` progress, skip, completion, and failure stages without a background minimize control.

## Coupled files
Imports `webview/src/components/InitIndexCard` and `test/helpers/store-mock`; uses host message events.

## Contract
Delivers `initIndexProgress` through window messages and asserts title, progressbar, counts, terminal states, and skip control.

## Invariants
All stages render in one card; no minimize-to-background control exists.