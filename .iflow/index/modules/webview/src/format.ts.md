## Responsibility
Pure formatting helpers for tokens, cost, time, and UI labels.
## Coupled files
Imports `../../shared/messages`, `../../shared/super-agent`, `../../shared/super-board`, `./i18n`.
## Contract
Exports fmtTokens, formatCost, formatCostPrecise, formatTime, and label helpers.
## Invariants
Labels use `t()` keys; Chinese source strings must keep exact output bytes.