## Responsibility
覆盖 UI 投影：`sendPlan` 后 todos 投影、他人步骤不被覆盖、长任务在 `list` 中的截断投影。

## Coupled files
`test/helpers/temp-dir.ts`
`src/panel/super-agent.ts`
`src/panel/worktree.ts`
`shared/super-agent.ts`
`src/acp/client.js`
`src/acp/protocol.js`
`shared/messages.js`

## Contract
`running()` 辅助函数以 hang 计划启动会话返回 harness 与 id；投影通过 `manager.list("main-1")[0]` 断言。

## Invariants
投影只读取会话状态，不改写客户端上报的原始条目；测试仓库与 worktree 根均为临时目录。