## Responsibility
Super Agent worktree isolation: name/branch derivation, root resolution and safety checks, git probes, dependency presets, create/commit/state inspection.

## Coupled files
Outline shows no import edges; exports are consumed by panel worktree flows.

## Contract
Exports `WORKTREE_CREATE_TIMEOUT_MS`, `SUPER_BRANCH_PREFIX`, `sanitizeWorktreeName`, `superBranchName`, `superIsolationDir`, `resolveSuperWorktreeRoot`, `createWorktree`, `commitWorktree`, `inspectWorktreeState`, `presetWorktreeDependencies`.

## Invariants
Create timeout is 120000 ms. Super branches use the `iflow/super/` prefix. Candidate roots pass a safety probe before use.