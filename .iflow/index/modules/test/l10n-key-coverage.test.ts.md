## Responsibility
Key reconciliation: every literal key in `t()` / `l10n.t()` calls must exist in the single source, and no dead keys remain.

## Coupled files
- `scripts/gen-l10n.mjs`

## Contract
Uses a small lexer that skips comments and regex literals and recurses into template `${...}`. Scans `src`, `webview/src`, `shared`. Ignores dynamic keys for missing detection. Skips `webview/src/i18n.ts` as a reference point.

## Invariants
Called keys are registered in `l10n/source.en.json`. No fully unreferenced keys remain in the source. Any literal appearance counts as a reference for the dead-key check.