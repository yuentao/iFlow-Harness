## Responsibility
VS Code extension activation and deactivation. Creates ChatPanel and registers commands, chat participant, and terminal capture.
## Coupled files
Import outline references panel, terminal, and jsonrpc modules; no other changed file confirmed.
## Contract
Exports activate/deactivate. Registers iflow.openPanel, iflow.restartCli, iflow.newSession, and selection commands.
## Invariants
Warm start and prefetch are fire-and-forget. Auto-open is gated by iflow.autoOpenPanel. Unregistered-setting warning is version-keyed.