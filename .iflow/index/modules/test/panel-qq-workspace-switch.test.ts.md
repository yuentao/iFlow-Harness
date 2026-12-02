# test/panel-qq-workspace-switch.test.ts

## Responsibility
Regression suite for QQ channel behaviour on workspace folder switches. Rebuilds the connection on root change and auto-starts when not running.

## Coupled files
`src/panel/panel.js`. `src/panel/qqbot-host.js` (QQBOT_APP_ID_SECRET_KEY). `src/qq/config.js` (QQ_SECRET_KEYS). `src/qq/settings-host.js`. `test/vscode-stub.js` (setWorkspaceFolders, fireWorkspaceFoldersChanged, resetWorkspaceFoldersStub).

## Contract
No exports; suite registers via describe/it. FakeAdapter instances are injected through qqbotDeps.adapterFactory and collected in an adapters list. makeIo supplies settings and a secrets map.

## Invariants
A real root change closes the old adapter and connects exactly once. Config is re-resolved from disk on rebuild. An unchanged root triggers no rebuild. No network and no spawn.