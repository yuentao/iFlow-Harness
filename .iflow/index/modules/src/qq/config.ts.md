## Responsibility
QQ remote task config layer: normalize and validate `iflow.qq.*` settings and gate channel startup as pure logic.

## Coupled files
Imports `vscode` `l10n`, `node:path` and `shared/qq-access.js`, `shared/qq-task.js`; only normalization, validation and gating live here.

## Contract
Exports `QqConfig`, `normalizeQqConfig`, `validateQqConfig`, `checkQqStartupGate`, `isWorkspaceCompatible`, `QQ_SECRET_KEYS`.

## Invariants
Dirty values collapse to defaults or clamped ranges and are recorded in `warnings`. Validation never repairs. Secret values are never printed.