# shared/super-agent.ts

## Responsibility
Super-agent session UI model: concurrency limits, isolation/integration labels, usage summation, todos normalisation, event reducer and failure/diagnostic handling.

## Coupled files
No coupled files confirmed in the inputs.

## Contract
Exports constants `DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS` (5), `DEFAULT_SUPER_MAX_ATTEMPTS` (2), `DEFAULT_MAX_SUPER_WORKTREES` (10), `SUPER_TODOS_MAX_ITEMS` (20), `SUPER_TODO_MAX_CHARS` (200), `SUPER_DIAGNOSTICS_MAX_EVENTS` (200) and helpers like `applySuperEvent`, `withIntegration`, `withUsage`, `retrySuperSession`, `applySuperDiagnostic`, `applySuperFailure`, `sumSuperUsage`, `normalizeSuperTodos`.

## Invariants
Concurrency clamped to 1–20; attempts to 1–5; worktrees to 1–100. Todos capped at 20 items of 200 chars.
