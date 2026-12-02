## Responsibility
Integration tests for git worktree dependency probing, presetting, and cleanup using real git and temp dirs.

## Coupled files
Imports `../src/panel/worktree.js`, `../src/panel/super-agent.js`, node:fs, node:path, and vitest.

## Contract
Exercises `detectDependencyDirs`, `presetWorktreeDependencies`, `createWorktree`, and `removeWorktree`.

## Invariants
Real git repos; 60s file timeout; dependency preset is idempotent; linked node_modules, venv, vendor dirs are detected.