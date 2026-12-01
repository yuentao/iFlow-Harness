## Responsibility
Handles host settings, context-window overrides and model-metadata host messages.

## Coupled files
webview/src/store/handlers/context.ts; ../runtime.

## Contract
Exports handleSettingsMessage. Covers defaultWorkspacePicked, hostSettings, contextWindowOverrides, modelMetadataState.

## Invariants
Theme migration runs once from localStorage to synced setting. UI scale is applied. Overrides are full replacements.