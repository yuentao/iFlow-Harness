## Responsibility
Integration tests for worktree root resolution, creation, listing, removal, merging, preview, and commit.

## Coupled files
Imports `../src/panel/worktree.js`, node:child_process, node:fs, node:os, node:path, and vitest.

## Contract
Exercises `createWorktree`, `listWorktrees`, `removeWorktree`, `mergeBranch`, `previewMerge`, and `commitWorktree`.

## Invariants
Real git repos and linked roots; clean, dirty, conflict, and user merge/cherry-pick paths are covered.