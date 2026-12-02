## Responsibility
End-to-end panel test for OS notification delivery: native toast vs. in-IDE `showInformationMessage` fallback.

## Coupled files
`src/panel/panel.js` supplies `ChatPanel` and `PanelServices`. `src/acp/protocol.js` supplies `RequestPermissionRequest`. `test/vscode-stub.js` supplies `setConfigOverrides`.

## Contract
Uses a `PanelServices.osNotify` hook to make the native transport fire or not. Permission requests trigger notifications. Calls `requestPermissionFromUser`, `openEditorTab`, `postSound`.

## Invariants
Fallback path uses `showInformationMessage`. Notification fires on agent-blocking cards. Native flag false exercises the fallback.
