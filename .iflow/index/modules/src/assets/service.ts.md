## Responsibility
F4 host-side manager for user-level CLI assets: custom slash commands, subagent definitions and skills. Scans directories and answers webview asset messages.

## Coupled files
`shared/asset-toml.js` for `parseCommandToml`. `shared/skill-scan.js` for frontmatter, skill roots and visibility. `src/memory/files.js` for `readIfExists`, `sha256`, `writeAtomic`. `shared/messages.js` for `AssetKind`, `AssetScope`, `AssetUi`, `AssetsStateUi`.

## Contract
Exports `AssetsServiceOptions` and class `AssetsService`. Handles message types `assetsState`, `assetContent`, `assetSaved`, `assetDeleted`. Writes are serialized through `writeChain`.

## Invariants
Asset names must match `^[A-Za-z0-9][A-Za-z0-9_-]*$`. Command scan caps at 200 items and depth 8. Saves are guarded by a content hash from `sha256`.