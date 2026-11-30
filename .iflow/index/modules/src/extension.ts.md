## Responsibility
Activates the VS Code extension, wires chat participant handling, and warns about unregistered iflow settings.
## Coupled files
src/panel/panel.js, src/panel/terminal.js, src/acp/jsonrpc.js.
## Contract
Exports activate(context: vscode.ExtensionContext): void; registers chat participant and selection reader.
## Invariants
Uses active editor selection when available; settings warning is keyed by iflow.unregisteredSettingsWarnedFor.