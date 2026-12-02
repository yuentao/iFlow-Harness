## Responsibility
Integration tests for the `src/panel/worktree.ts` git worktree lifecycle: probe, create, list, remove, merge, preview-merge, commit, and super worktree root resolution.

## Coupled files
Imports `probeGitRepo`, `createWorktree`, `listWorktrees`, `removeWorktree`, `mergeBranch`, `previewMerge`, `commitWorktree`, `inspectWorkingTree`, `superWorktreeRoot`, `resolveSuperWorktreeRoot`, `externalSuperWorktreeRoot`, `superIsolationDir`, `worktreePathFor` from `src/panel/worktree.ts`.

## Contract
Covers clean/dirty/conflict merge and preview-merge paths. Covers in-progress user merge and cherry-pick guards. Covers linked-repo toplevel resolution and `.git/info/exclude` writes.

## Invariants
Synthetic paths under `tmpdir()` only. Global super worktree root lives at `~/.iflow/super/worktrees`. `sanitizeWorktreeName` neutralizes `../../etc/passwd`.
