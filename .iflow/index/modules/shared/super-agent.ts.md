## Responsibility
Super-session domain model. Exports concurrency/attempt/worktree clamps, events, reports, diagnostics, and failure helpers.

## Coupled files
No explicit import paths in outline; `SuperSessionUi` is the base for `shared/super-board.ts`.

## Contract
`applySuperEvent`, `retrySuperSession`, `applySuperDiagnostic`, and `applySuperFailure` provide pure state transitions.

## Invariants
Concurrency defaults to 5 (1–20), attempts to 2 (1–5), worktrees to 10 (max 100). Todos cap at 20 items and 200 chars.