# webview/src/components/ComposerAttachments.tsx

## Responsibility
Presentational rows for non-image attachment chips with staging placeholders, plus image preview strips with caption inputs.

## Coupled files
`webview/src/i18n.ts`, `webview/src/components/ui.tsx`, `webview/src/components/Composer.tsx`.

## Contract
Exports `ImageAttachment` type, `ComposerAttachments({ attachments, staging, onRemoveAttachment })` and `ComposerImagePreviews`. Consumes callbacks from the parent Composer; holds no state.

## Invariants
Pure rendering — all state and callbacks live in `Composer.tsx`. Staging entries render spinner + name; images carry optional `caption` forwarded via `sendPrompt.imageCaptions`.
