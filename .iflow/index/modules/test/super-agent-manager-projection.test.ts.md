## Responsibility
Vitest suite for SuperAgentManager projection: todo plan updates, foreign-entry filtering and long task text projection.

## Coupled files
Imports `src/panel/super-agent.js`, `src/panel/worktree.js`, `shared/super-agent.js`, `shared/messages.js`.

## Contract
`makeRepo` temp git repos; `sendPlan` drives plan updates; `running()` helper yields a live session; 60000 ms timeouts.

## Invariants
Todos from other owners are filtered out; projected task text stays bounded in `list("main-1")` results.