## Responsibility
Composer toolbar: model/think-level menu with search, efficiency mode, attachments, enhance and send/stop controls for the chat composer.

## Coupled files
`webview/src/components/ComposerUsageChip.tsx`, `webview/src/components/ui.tsx`, `webview/src/i18n.ts`, `shared/messages.ts`

## Contract
Exports `ComposerToolbar` and `ComposerToolbarProps`. Props carry models, current model id, think state, lock/pending flags and `send`/`updateHostSetting` callbacks.

## Invariants
Model search row appears only past `MODEL_SEARCH_MIN` models. Blocked think level renders a locked state. Disabled state follows `controlsLocked` and `sendBlocked`. Never emits an unsupported command.
