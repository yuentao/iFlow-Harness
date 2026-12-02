## Responsibility
Settings modal with grouped tabs: api, chat, appearance, mcp, memory, assets, super, qq, runtime; hosts per-section rows.

## Coupled files
`webview/src/store` for `send`, `hostSettings`, `updateHostSetting`; `shared/messages` UI types.

## Contract
Exports `SettingsModal` and `SettingsTab`. Tab groups live in `TAB_GROUPS` with refs for keyboard focus.

## Invariants
One row primitive per input species. Rows write through `updateHostSetting` patches.