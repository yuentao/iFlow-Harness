## Responsibility
Vitest suite for SuperAgentManager attachments: prompts, image blocks, capTail truncation, 210-block transcript windows.

## Coupled files
Imports `src/panel/super-agent.js`, `src/panel/worktree.js`, `shared/super-agent.js`, `shared/messages.js`.

## Contract
Temp git repos via `makeRepo`; `FakeClient` replaces `AcpClient`; per-file `vi.setConfig` timeouts of 60000 ms.

## Invariants
`beforeAll` redirects worktree root via `setSuperWorktreeRootForTests`; `afterAll` restores hooks and removes temp dirs.