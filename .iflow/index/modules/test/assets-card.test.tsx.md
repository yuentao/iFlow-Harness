## Responsibility
jsdom React tests for `AssetSection` covering list, create form, AI generation, TOML view and delete flows.

## Coupled files
- `webview/src/components/AssetCard.tsx`
- `webview/src/store.ts`
- `webview/src/i18n.ts`

## Contract
Mocks store (`send`, `notify`) and i18n. Drives `assetsState`, `assetContent`, `assetSaved`, `assetDeleted` and `assetGenerated` messages.

## Invariants
Asset body textarea is the mono one. Requirement textarea is non-mono. Copy button uses aria-label `复制原始 TOML`.