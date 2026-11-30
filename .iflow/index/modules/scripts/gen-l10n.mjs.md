## Responsibility
Generates localization bundle and webview i18n artifacts from l10n source JSON.
## Coupled files
Reads `l10n/source.en.json`; writes `l10n/bundle.l10n.en.json` and `webview/src/i18n.ts`.
## Contract
Exposes readSource, buildArtifacts, generate, and check; generate writes artifacts and check detects drift.
## Invariants
EOL normalization is applied before artifact comparison in check.