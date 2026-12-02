## Responsibility
Covers super isolation release and stale worktree cleanup.

## Coupled files
Uses `src/panel/super-agent.js`, `src/panel/worktree.js`, and `shared/super-agent.js`.

## Contract
Tests no-commit release, retry after failure, dirty worktree retention, and stale sweep criteria.

## Invariants
Released is set only after directory and branch removal; dirty or unmerged worktrees are kept.