# webview/src/components/AssetCard.tsx

## Responsibility
Settings section for listing, previewing, editing, creating, generating and deleting assets (commands, agents, skills) with conflict detection and refresh.

## Coupled files
`webview/src/store.ts`, `webview/src/use-host-message.ts`, `webview/src/i18n.ts`, `webview/src/format.ts`, `webview/src/components/Markdown.tsx`, `webview/src/components/ui.tsx`, `webview/src/components/settings-types.ts`, `shared/messages.ts`.

## Contract
Exports `AssetSection({ busy, onHeader })`; sends `saveAsset`, `createAsset`, `generateAsset`, delete and list requests; uses `useSettingsHeader` for section header.

## Invariants
Request ids increase monotonically via `nextRequestId`. Edit requests track `hash` for conflict detection. Deleting requires `ConfirmDialog`. `asset name` must match `ASSET_NAME_RE`.
