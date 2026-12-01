## Responsibility
Activates the VS Code extension, chat participant, and settings warning.
## Coupled files
src/acp/jsonrpc.ts
## Contract
Exports activate; registers chat participant and forwards prompts to ChatPanel.
## Invariants
Unregistered iflow settings are warned once per extension version.