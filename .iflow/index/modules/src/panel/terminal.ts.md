## Responsibility
Records integrated-terminal shell executions and opens commands in a managed terminal.

## Coupled files
Uses VS Code shell-integration execution APIs through local structural types.

## Contract
Exports `TerminalRecorder`, singleton accessors, reset helpers, and `openInTerminal`.

## Invariants
Records cap at 20 entries and 65,536 output characters; capture is extension-lifetime.