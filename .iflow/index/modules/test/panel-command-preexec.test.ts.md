## Responsibility
Tests slash-command preexec lookup and command-name parsing in ChatPanel.

## Coupled files
Imports ChatPanel, shared/command-preexec, vscode-stub.

## Contract
Vitest suite; uses temp command roots and fake readFile.

## Invariants
Miss returns null; unclosed text is handled; global/project roots differ.