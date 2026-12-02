## Responsibility
Vitest suite for real git integration: commit/edit plans, merge requests, `spawnMerge` and merge backup dirs.

## Coupled files
Imports `src/panel/super-agent.js`, `src/panel/worktree.js`, `shared/super-agent.js`, `shared/messages.js`.

## Contract
`makeRepo` temp repos; `FakeClient` plans `commit`, `edit`, `complete`; `setMergeBackupRootForTests`; 60000 ms timeouts.

## Invariants
`beforeAll` redirects worktree and backup roots; `afterAll` restores hooks and deletes temp dirs.