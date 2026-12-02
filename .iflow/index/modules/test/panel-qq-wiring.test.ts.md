# test/panel-qq-wiring.test.ts

## Responsibility
Vitest suite for panel-level QQ wiring. Covers stopQq gating, config actions, task projection capping, unbind, inbound coercion and settings sync.

## Coupled files
`src/panel/panel.js` (ChatPanel, capQqTaskProjection, isQqHealthHealthy). `src/qq/config.js` (QqConfig). `src/qq/settings-host.js` (QqSettingsIo). `test/vscode-stub.js` wire helpers.

## Contract
No exports; suite registers via describe/it. makeIo returns an io plus a writes log. makeConfig merges QqConfig overrides. QqHostPorts snapshots and WebviewToHost messages are asserted.

## Invariants
stopQq waits on a gate promise before close resolves. Allowlist and cooldown paths emit sendToast. Settings changes push snapshots through pushSnapshot and pushQqSettings.