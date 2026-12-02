## Responsibility
Host-owned extension settings mirrored for the settings panel in the chat store.
## Coupled files
Types from `shared/messages`; uses `webview/src/store/runtime.ts` and `webview/src/store/types.ts`.
## Contract
Exports `SettingsSlice` and `createSettingsSlice`; provides `hostSettings`, `updateHostSetting`, overrides view, model metadata.
## Invariants
VSCode config is source of truth. Updates apply UI scale and send `setHostSettings`; pointer changes clear models.