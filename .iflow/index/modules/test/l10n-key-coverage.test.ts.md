## Responsibility
Reconciles every t()/l10n.t() literal key against l10n/source.en.json.

## Coupled files
`scripts/gen-l10n.mjs`, `l10n/source.en.json`, `webview/src/i18n.ts`

## Contract
Tokenizer scans src, webview/src, shared for call keys and dead keys.

## Invariants
Dynamic keys excluded; dead-key check conservative; generated i18n.ts skipped.