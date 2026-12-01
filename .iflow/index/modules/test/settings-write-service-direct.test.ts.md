## Responsibility
Direct tests for SettingsWriteService and ChatPanel's thin delegation wiring.

## Coupled files
Imports ChatPanel, SettingsWriteService, and VSCode APIs; injects narrow deps.

## Contract
Writes only single-key getConfiguration().update; surfaces real rejection reason in toast.

## Invariants
No whole-file writes; pending settings apply through panel delegate; errors preserve detail.