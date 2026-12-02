## Responsibility
Normalizes, validates and gate-checks `iflow.qq.*` settings; holds secret key names and pure logic without `vscode` runtime imports.

## Coupled files
`src/qq/settings-host.ts`, `shared/qq-access.ts`, `shared/qq-task.ts`, `src/qq/qqbot/ws-transport.ts`

## Contract
Exports `QqConfig`, `normalizeQqConfig`, `validateQqConfig`, `checkQqStartupGate`, `isWorkspaceCompatible`, `QQ_SECRET_KEYS`, `QqConfigIssue`.

## Invariants
Dirty values collapse to defaults or allowed ranges and are reported in `warnings`; validation reports problems without fixing them; no logging.
