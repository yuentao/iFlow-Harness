## Responsibility
Super-agent session model: concurrency, attempt and worktree limits, visibility rules, isolation labels, integration states.

## Coupled files
Imports UserQuestion from the ACP protocol module and SuperStatus helpers from ./super-status.js.

## Contract
Exports clamp helpers, hasActiveSuperSession, superSessionVisibleInMain, superIsolationLabel and Super* types.

## Invariants
Concurrency clamps to 1–20, attempts to 1–5, worktrees to at most 100.