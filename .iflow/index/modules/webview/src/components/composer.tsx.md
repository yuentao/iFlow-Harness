## Responsibility
Composer input surface. Handles text, images, attachments, slash commands, history, enhancement, and send/stop controls.

## Coupled files
Re-exports `ImageAttachment` from `./ComposerAttachments`.

## Contract
Exports `Composer`, `MEMORY_CURATE_COMMAND`, two memory-curate predicates, and type `ImageAttachment`.

## Invariants
Image limit is 4; image size limit is 5 MB. File size limit is 50 MB. Timeouts guard mention, context, stage, stop.