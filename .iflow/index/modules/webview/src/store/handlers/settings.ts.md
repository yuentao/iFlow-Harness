## Responsibility
Handles the settings and model-metadata domain: default workspace, host settings mirror, UI scale, theme migration, context-window overrides and model metadata state.

## Coupled files
`webview/src/store/runtime.ts`
`webview/src/store/handlers/context.ts`
`webview/src/store/handlers/index.ts`

## Contract
`handleSettingsMessage: HostMessageHandler` claims `defaultWorkspacePicked`, `hostSettings`, `contextWindowOverrides`, `modelMetadataState`. Applies `applyUiScale(uiFontSize, uiDensity)` and `superProfilePointerCleared`.

## Invariants
The one-shot `iflow-theme` localStorage migration hands the legacy value to the host once and removes the key. `localStorage` access is wrapped in try/catch.