## Responsibility
Directly tests SettingsWriteService plus ChatPanel's thin delegation wiring.
## Coupled files
Imports src/panel/panel.js, src/panel/settings-write-service.js, vscode, Node fs/path/os/url, and vitest.
## Contract
Injects narrow config, globalState, toast and log deps; checks single-key Global update and error toast detail.
## Invariants
Writes only through getConfiguration("iflow").update(key, value, Global); failure toast preserves real VSCode reason.