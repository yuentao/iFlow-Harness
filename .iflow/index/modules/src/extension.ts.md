## Responsibility
VS Code extension entry point. Activates ChatPanel, terminal recording, commands and warm-start hooks.
## Coupled files
Imports ./panel/panel.js, ./panel/terminal.js and ./acp/jsonrpc.js.
## Contract
Exports activate and deactivate; registers iflow commands and chat participant.
## Invariants
Module-level panel supports deactivate; warm start follows iflow.warmStart; recorder attaches at activation.