## Responsibility

Renders `/init` index progress card; subscribes to `initIndexProgress` and `init-index` status blocks.

## Coupled files

Imports `../../../shared/messages`, `../i18n`, `../store`, `../use-host-message`, `./ui`, and `lucide-react`.

## Contract

Exports `InitIndexProgress`, `useInitIndexProgress`, and `InitIndexCard`; accepts optional `progress` prop.

## Invariants

Uses stable `blocks` selector; resets progress on `sessionId` change; keeps completed and failed cards visible.