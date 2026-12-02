## Responsibility
Vitest suite for SuperAgentManager ownership: owner-scoped listing, `cancelAll`, `forgetMainSession` and archiving.

## Coupled files
Imports `src/panel/super-agent.js`, `src/panel/worktree.js`, `shared/super-agent.js`, `shared/messages.js`.

## Contract
Owner passed as string or getter to `makeManager`; owner switched at runtime to check isolation of `list` and `cancelAll`.

## Invariants
`archivableSessions` drives archiving; `forgetMainSession` reports live and archived worktrees; `keepWorktree` keeps worktrees.