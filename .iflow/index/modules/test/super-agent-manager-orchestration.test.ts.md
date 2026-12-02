## Responsibility
Vitest suite for orchestration: new-session prompt, permissions, user questions, cancel, queue limits, dispose, usage.

## Coupled files
Imports `src/panel/super-agent.js`, `src/panel/worktree.js`, `shared/super-agent.js`, `shared/messages.js`.

## Contract
`makeRepo` temp git repos and a no-git dir; `FakeClient` records `newSessionRequests` and `eventLog`; 60000 ms timeouts.

## Invariants
Repeat `cancel` and unknown ids return distinct outcomes; `cleanup` removes the session worktree.