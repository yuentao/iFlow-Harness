## Responsibility
Generates English l10n artifacts from `l10n/source.en.json` for host bundle and webview i18n.

## Coupled files
`l10n/source.en.json`; `l10n/bundle.l10n.en.json`; `webview/src/i18n.ts`.

## Contract
Exports `readSource`, `buildArtifacts`, `setLocale`, `t`; CLI writes artifacts or `--check` diffs temp output.

## Invariants
`i18n.ts` is auto-generated; only the `en` object is generated; `--check` exits non-zero on drift.