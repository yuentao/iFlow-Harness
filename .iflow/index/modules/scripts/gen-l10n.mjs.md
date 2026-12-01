## Responsibility
Generates `l10n/bundle.l10n.en.json` and `webview/src/i18n.ts` from `l10n/source.en.json`, and checks for drift.

## Coupled files
Reads `l10n/source.en.json`. Writes `l10n/bundle.l10n.en.json` and `webview/src/i18n.ts`.

## Contract
Exports `readSource`, `buildArtifacts`, `generate`, `check`. `i18n.ts` also gains `Locale`, `setLocale`, `isEnglish`, `t`.

## Invariants
`check` rebuilds into a temp directory and compares normalized EOL text, failing on drift.
