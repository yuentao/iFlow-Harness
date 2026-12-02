## Responsibility
Declares the editor-state header override contract (`SectionHeader`, `SectionHeaderSetter`) shared by the settings shell and its child sections.

## Coupled files
`webview/src/components/ui.tsx`, `webview/src/components/settings-types.ts`

## Contract
Exports `SectionHeader` with `back: () => void` and `title: string`; exports `SectionHeaderSetter = (header: SectionHeader | null) => void`.

## Invariants
A section publishes its header or clears it with `null`. No child imports the parent shell; this module exists to break that reverse type import.
