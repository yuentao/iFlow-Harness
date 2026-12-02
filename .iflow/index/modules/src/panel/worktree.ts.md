## Responsibility
Git worktree lifecycle for panel sub-sessions: path naming, super-isolation root resolution, dependency presetting, create/commit/inspect/remove.

## Coupled files
`src/panel/super-agent.ts`

## Contract
Exports `createWorktree`, `commitWorktree`, `inspectWorktreeState`, `discardFailedWorktree`, `resolveSuperWorktreeRoot`, `superBranchName`, `probeGitRepo`, `presetWorktreeDependencies` and related types/constants.

## Invariants
`WORKTREE_CREATE_TIMEOUT_MS` bounds creation; `SUPER_BRANCH_PREFIX` prefixes super branches; test-only root override via `setSuperWorktreeRootForTests`.
