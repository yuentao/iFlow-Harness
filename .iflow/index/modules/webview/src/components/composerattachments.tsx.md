## Responsibility
Composer attachment row. Renders non-image attachment chips and staging placeholders.

## Coupled files
Imports `../i18n`, `./ui`, `lucide-react`.

## Contract
Exports `ImageAttachment`, `ComposerAttachments`, `ComposerImagePreviews`, and their props interfaces.

## Invariants
Pure presentation. State and callbacks live in Composer. Image attachments carry base64 data, MIME type, optional caption.