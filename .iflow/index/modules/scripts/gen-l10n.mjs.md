## Responsibility
Generates both English l10n artifacts from `l10n/source.en.json`: the host bundle and the webview i18n dictionary.

## Coupled files
`l10n/bundle.l10n.en.json`
`webview/src/i18n.ts`
`package.json`

## Contract
Exports `Locale`, `setLocale`, `t`, `readSource`, `buildArtifacts`. `--check` regenerates into a temp dir and diffs; non-zero exit on drift. Write mode emits both targets.

## Invariants
Source of truth is `l10n/source.en.json`; per-target overrides use `{ host, webview }` objects. Generated files must not be edited by hand. EOL is normalised to `\n` before comparison.