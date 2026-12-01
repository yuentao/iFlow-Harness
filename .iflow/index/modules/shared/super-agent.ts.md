## Responsibility
Super-session UI state, limits, events, retries, diagnostics, todos, and usage.
## Coupled files
- `shared/super-board.ts`
## Contract
Exports limits, SuperSessionUi, SuperEvent, applySuperEvent, applySuperDiagnostic, applySuperFailure, retrySuperSession.
## Invariants
Concurrent default 5, range 1-20. Attempts default 2, range 1-5. Worktrees default 10, max 100. Diagnostics cap 200.