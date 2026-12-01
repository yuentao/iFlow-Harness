## Responsibility
Real-git tests for worktree dependency preset and cleanup.

## Coupled files
Imports `src/panel/worktree.js`; uses node:child_process, node:fs, node:os, node:path.

## Contract
Uses createWorktree, presetWorktreeDependencies, probeGitRepo, removeWorktree, superBranchName; 60s timeouts.

## Invariants
Preset is idempotent. Empty and outside targets are handled. Linked node_modules and cleanup are covered.