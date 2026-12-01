## Responsibility
Generates English l10n artifacts from l10n/source.en.json.
## Coupled files
Reads l10n/source.en.json; writes l10n/bundle.l10n.en.json and webview/src/i18n.ts.
## Contract
Exports Locale, setLocale, t, readSource, buildArtifacts; CLI writes artifacts or runs --check.
## Invariants
webview/src/i18n.ts is auto-generated; run npm run l10n:gen after source changes; --check exits non-zero on drift.