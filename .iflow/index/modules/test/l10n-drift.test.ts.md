## Responsibility
Guards l10n single-source generation against drift in committed artifacts.

## Coupled files
`scripts/gen-l10n.mjs`, `l10n/bundle.l10n.en.json`, `webview/src/i18n.ts`

## Contract
buildArtifacts/readSource regenerate bundle and i18n.ts byte-for-byte.

## Invariants
Five historical conflicts resolve to agreed English; per-target keys may differ.