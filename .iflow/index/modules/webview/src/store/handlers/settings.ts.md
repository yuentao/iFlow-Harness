## Responsibility
Handles host settings, context-window overrides and model-metadata messages for the store.

## Coupled files
Uses `webview/src/store/handlers/context.ts`; imports `../runtime` helpers.

## Contract
`handleSettingsMessage` mirrors settings, applies UI scale, migrates legacy theme, and replaces override views.

## Invariants
Theme migration runs once; localStorage failures are ignored; model metadata is stored as host state.