## Responsibility
Generates l10n bundle and webview i18n.

## Coupled files
l10n/source.en.json, l10n/bundle.l10n.en.json, webview/src/i18n.ts

## Contract
buildArtifacts(source) returns bundleText and i18nText; generate writes, check detects drift.

## Invariants
Normalizes CRLF to LF; check compares generated text to files.