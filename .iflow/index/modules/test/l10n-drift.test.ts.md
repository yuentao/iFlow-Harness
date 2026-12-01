## Responsibility
Drift guard: regenerated l10n artifacts must match the committed files byte-for-byte.

## Coupled files
scripts/gen-l10n.mjs, l10n/bundle.l10n.en.json, webview/src/i18n.ts

## Contract
Uses buildArtifacts and readSource from scripts/gen-l10n.mjs; parses the inline webview en dictionary.

## Invariants
Five historical conflicts resolve to agreed English. Host/webview English differs only for declared per-target keys.