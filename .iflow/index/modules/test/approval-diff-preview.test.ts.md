## Responsibility
Tests `ChatPanel` approval previews, including diff locations and oversized preview payloads.

## Coupled files
`src/panel/panel.js`, `src/acp/protocol.js`, `shared/messages.js`

## Contract
Builds a fake `vscode.ExtensionContext`, watchers and `PanelServices`, then drives `shownApproval` and reads `pendingApproval` from `getState()`.

## Invariants
Preview payloads above 256 KiB are exercised (`256 * 1024 + 1`). Temp storage directories are created per test and removed afterwards.