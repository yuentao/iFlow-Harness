## Responsibility
Real-git regression tests for Super Agent worktree terminal recycling and stale sweep.

## Coupled files
Imports `src/panel/super-agent.js` and `shared/super-agent.js`.

## Contract
Covers default recycle, keepWorktree retention, dirty-worktree guard, maxKeep sweep, and failed/cancelled skip.

## Invariants
Branch survives directory recycle; only clean unmerged worktrees are swept; newest maxKeep directories remain.