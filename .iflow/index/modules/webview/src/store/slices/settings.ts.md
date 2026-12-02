## Responsibility
Mirror of host-owned extension settings for the settings panel, plus context-window overrides and model metadata state.

## Coupled files
`webview/src/store/runtime.ts`
`webview/src/store/types.ts`
`shared/messages`

## Contract
Exports `SettingsSlice` and `createSettingsSlice`. Fields `hostSettings`, `contextWindowOverridesView`, `modelMetadata`; action `updateHostSetting`.

## Invariants
VSCode configuration is the source of truth. `updateHostSetting` optimistically merges the patch, clears `superProfileModelsView` when `superProfilePointerCleared`, calls `applyUiScale`, then sends `setHostSettings`.
