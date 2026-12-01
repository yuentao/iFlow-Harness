## Responsibility
Panel-level tests for OS notification fallback and permission prompt notifications.

## Coupled files
Uses ChatPanel, PanelServices, ACP protocol types, vscode stub and temp storage.

## Contract
Covers requestPermissionFromUser toast delivery, native fallback, sound and duplicate handling.

## Invariants
Native toast failure falls back to showInformationMessage. Permission prompts stay bounded by timeout.