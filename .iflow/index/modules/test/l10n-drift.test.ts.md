## Responsibility
Verifies committed l10n artifacts regenerate byte-for-byte from the single source and that per-target overrides are honoured.

## Coupled files
- `scripts/gen-l10n.mjs`
- `l10n/bundle.l10n.en.json`
- `webview/src/i18n.ts`

## Contract
Imports `buildArtifacts` and `readSource`. Rebuilds artifacts and compares against committed files. Extracts the inline `en` webview dictionary via `Function`. Asserts the 5 historical conflict keys.

## Invariants
Generated files must match byte-for-byte. Differing host/webview English is allowed only for declared per-target keys. The name-wording key keeps its agreed string.