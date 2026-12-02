## Responsibility
Shared webview UI kit: buttons, inputs, modals, dropdowns, settings rows and miscellaneous widgets.

## Coupled files
`webview/src/components/settings-types.ts`

## Contract
Exports `ModalShell`, `Button`, `IconButton`, `TextInput`, `CommitTextInput`, `TextArea`, `Select`, `SearchInput`, `Switch`, `Checkbox`, `Dropdown`, `ConfirmDialog`, `ImageLightbox`, `getFocusable`, `useCountdown`, `CountdownBar`, `fuzzyScore`, `Chip`, `HelpTip`, `FileRef` and shared class constants.

## Invariants
Class constants are exported strings so styling stays consistent. Settings section headers follow the `SectionHeader` contract from `settings-types.ts`.
