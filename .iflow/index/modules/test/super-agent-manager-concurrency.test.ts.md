## Responsibility
Vitest suite for SuperAgentManager concurrency limits and `cleanup` refusal while a session is gated on commit.

## Coupled files
Imports `src/panel/super-agent.js`, `src/panel/worktree.js`, `shared/super-agent.js`, `shared/messages.js`.

## Contract
Temp git repos via `makeRepo`; `FakeClient` plans like `commit-gated-dispose` and `hang`; `vi.setConfig` timeouts of 60000 ms.

## Invariants
`beforeAll` redirects worktree root via `setSuperWorktreeRootForTests`; `afterAll` restores hooks and removes temp dirs.