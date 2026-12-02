## Responsibility
Integration tests for worktree dependency preset and removal. Runs real git (init / worktree / deps install) in temp dirs. Uses `vi.setConfig` to raise timeouts to 60000 ms for this file only.

## Coupled files
Imports `createWorktree`, `presetWorktreeDependencies`, `probeGitRepo`, `removeWorktree`, `superBranchName` from `src/panel/worktree.ts`.

## Contract
Covers node_modules copy fidelity via bigint `statSync` inode/stat comparison. Covers preset idempotency via marker mtime. Covers empty, outside, symlinked and EXDEV worktree targets.

## Invariants
Source repo node_modules inode is unchanged after removal. Per-file timeout override does not change global `testTimeout`. Created repos use `core.autocrlf false`.
