## Responsibility
覆盖编排层面：MCP 状态回调、权限与 `exit_plan_mode`/`onUserQuestions` 应答、`respond`、`cancel`/`cancelAll`、`dispose`、并发排队与 token 用量统计。

## Coupled files
`test/helpers/temp-dir.ts`
`src/panel/super-agent.ts`
`src/panel/worktree.ts`
`shared/super-agent.ts`
`src/acp/client.js`
`src/acp/protocol.js`
`shared/messages.js`

## Contract
`FakeClient.eventLog` 统计回调次数；`cancel` 对不存在与已归档会话返回不同结果；非 git 目录 spawn 时报告进入失败态。

## Invariants
`respond` 必须在 `needs_input` 挂起时调用；`dispose` 后的会话不再被保留；worktree 根始终经测试钩子重定向。