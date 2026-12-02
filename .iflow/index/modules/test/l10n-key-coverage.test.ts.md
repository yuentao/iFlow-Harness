## Responsibility
Verifies literal `t()` and `l10n.t()` keys exist in `l10n/source.en.json` and reports unreferenced keys.

## Coupled files
`scripts/gen-l10n.mjs`, `l10n/source.en.json`, `src`, `webview/src`, `shared`, `webview/src/i18n.ts`.

## Contract
Tokenizes source to skip comments and regex; recursively scans template expressions; ignores dynamic keys for missing checks.

## Invariants
Missing literal keys fail. Dead-key detection is conservative. Generated `webview/src/i18n.ts` is excluded from scanning.