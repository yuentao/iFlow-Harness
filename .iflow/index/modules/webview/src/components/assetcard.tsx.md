## Responsibility
Settings asset management section. Lists, creates, edits, deletes, and generates assets.

## Coupled files
Imports `../store`, `../use-host-message`, `../i18n`, `../format`, `./Markdown`, `./ui`, `./settings-types`.

## Contract
Exports `AssetSection`. Handles host asset messages for detail, edit, save, create, delete, and generate.

## Invariants
Request sequence guards stale replies. Pending save/create/delete state is tracked; refresh reloads asset state.