# webview/src/components/ApprovalCard.tsx

## Responsibility
Renders the tool-execution permission prompt surfaced by a pending `session/request_permission`, with risk-tiered option buttons, countdown and fullscreen panel support.

## Coupled files
`shared/messages.ts`, `webview/src/store.ts`, `webview/src/i18n.ts`, `webview/src/components/ui.tsx`, `webview/src/components/DiffView.tsx`.

## Contract
Exports `ApprovalCard`; sorts options via `KIND_ORDER`, maps kinds to Button variants, canonicalizes labels from `OPTION_LABEL`/`KIND_ACTION`. Sends the answer through `useChat().send`.

## Invariants
"allow_once" is primary; "allow_always" stays outlined with a lock glyph. Local `answered` state blocks double submits. Keyboard shortcuts target the actions row.
