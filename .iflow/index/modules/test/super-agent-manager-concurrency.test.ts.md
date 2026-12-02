## Responsibility
覆盖 `SuperAgentManager` 的并发上限（`DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS`）与 `cleanup` 在 commit-gated / manual 集成模式下的拒绝与放行。

## Coupled files
`test/helpers/temp-dir.ts`
`src/panel/super-agent.ts`
`src/panel/worktree.ts`
`shared/super-agent.ts`
`src/acp/client.js`
`src/acp/protocol.js`
`shared/messages.js`

## Contract
复用 `FakeClient` 与 `makeManager` 装配；第二个 spawn 超限时进入 `queued`；`cleanup` 返回结果取决于集成模式。

## Invariants
每个用例自建临时 git 仓库并在 `afterAll` 清理；worktree 根经 `setSuperWorktreeRootForTests` 重定向，不写 `~/.iflow/super/worktrees`。