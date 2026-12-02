## Responsibility
Renders the profile-switch choice dialog for a pending credentials switch (`PendingProfileSwitchUi`) as a custom modal.

## Coupled files
Imports `webview/src/store`, `webview/src/i18n`, `webview/src/components/ui`, `shared/messages`, `lucide-react`, `react`.

## Contract
Exports `ProfileSwitchCard`. `true` keeps the session, `false` starts new, `null` cancels; sends `respondProfileSwitch` with `pending.id`.

## Invariants
Modal is non-dismissible `alertdialog`. First click locks buttons via `answered`. Cancel calls `clearPending()` on the store.
