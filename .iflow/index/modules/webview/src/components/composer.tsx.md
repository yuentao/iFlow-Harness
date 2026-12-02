# webview/src/components/Composer.tsx

## Responsibility
Main prompt composer: text input, image and file attachments, slash-command and @-mention handling, model/thinking selectors, stop/compress controls, history recall and enhance hooks.

## Coupled files
`webview/src/components/ComposerAttachments.tsx`, `webview/src/components/ComposerEnhance.tsx`, `webview/src/components/ComposerHistory.tsx`, `webview/src/store.ts`, `webview/src/i18n.ts`, `shared/messages.ts`.

## Contract
Exports `Composer()`, `MEMORY_CURATE_COMMAND`, `isMemoryCurateCommand`, `isMemoryCurateInvocation`, and re-exports `ImageAttachment`. Sends `sendPrompt`, `cancel`, `compress` and related host messages through `useChat`.

## Invariants
Attachment size/count limits constant (`MAX_IMAGES=4`, `MAX_IMAGE_BYTES=5MiB`, `MAX_FILE_BYTES=50MiB`). Stop is disabled while replaying, initializing or during remote takeover. `cancelEnhance` is sent before re-enhancing.
