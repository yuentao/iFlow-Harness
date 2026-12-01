## Responsibility
Key reconciliation: every literal t() / l10n.t() key in source must be registered, and no dead keys remain.

## Coupled files
scripts/gen-l10n.mjs, l10n/source.en.json, webview/src/i18n.ts

## Contract
Tokenizes src, webview/src and shared, skipping comments and regex literals, and recurses into template interpolations.

## Invariants
Dynamic keys are excluded from the missing-key check. webview/src/i18n.ts is not scanned as a reference point.