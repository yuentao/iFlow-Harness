## Responsibility
Static guard tests for UI kit control usage, theme tokens, modal/menu behavior, and component invariants.
## Coupled files
Reads webview/src/components/ui.tsx, Composer.tsx, SettingsModal.tsx, ApprovalCard.tsx, styles.css.
## Contract
Checks native controls, color tokens, TextInput/ModalShell/ConfirmDialog, menu positioning.
## Invariants
jsdom for menu/input tests; only webview/src/components/ui.tsx and Composer.tsx may own native text controls.