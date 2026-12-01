## Responsibility
Mirrors host-owned extension settings for the settings panel and applies UI scale changes.

## Coupled files
- `webview/src/store/runtime.ts`

## Contract
Exports `SettingsSlice`, `createSettingsSlice`. `updateHostSetting` patches host settings and applies UI scale.

## Invariants
Host settings are source of truth. Patch merges optimistically. Profile-pointer change clears `superProfileModelsView`.