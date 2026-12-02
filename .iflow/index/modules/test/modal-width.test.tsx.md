## Responsibility
CSS contract and DOM tests for the modal width tiers of the webview dialogs.

## Coupled files
`webview/src/styles.css`, `webview/src/components/ui.tsx`; wide and narrow dialog files under `webview/src/components/`.

## Contract
Reads sources with `node:fs`; uses `WIDE_DIALOGS`, `NARROW_DIALOGS`, `modalCall`; renders `ModalShell` and `ConfirmDialog` via `createRoot`.

## Invariants
Every tier keeps `min(var(--modal-*), calc(100vw - 32px))`; `MemoryQuickAdd.tsx` and `ProfileSwitchCard.tsx` stay at 400px.
