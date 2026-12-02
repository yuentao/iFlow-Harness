## Responsibility
VS Code extension entry point: registers the chat panel, chat participant, terminal recorder, commands and settings warning on activation.

## Coupled files
`src/panel/panel.js` for `ChatPanel`. `src/panel/terminal.js` for `getTerminalRecorder` and `disposeTerminalRecording`. `src/acp/jsonrpc.js` for `errorMessage`.

## Contract
Exports `activate(context)` and `deactivate()`. Registers commands `iflow.openPanel`, `iflow.restartCli`, `iflow.newSession`, `iflow.askSelection`, `iflow.addSelectionToContext`.

## Invariants
`deactivate` awaits CLI teardown via the module-level `panel` reference. Warm start, workspace prefetch and stale-attachment sweep run at activation. `iflow.autoOpenPanel` controls auto-opening the tab.