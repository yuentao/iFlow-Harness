## Responsibility
覆盖 `SuperAgentManager` 卡死看门狗：进程存活但无 session/update 的子会话被判失败，有心跳时免误杀。

## Coupled files
`src/panel/super-agent.js`、`src/acp/client.js`、`src/acp/protocol.js`、`shared/super-agent.js`。

## Contract
WatchdogFakeClient 只实现管理器用到的最小客户端表面；用 `spawn` 与 `waitFor` 断言终态与队列放行。

## Invariants
`SUPER_STALL_WATCHDOG_RUNNING_MS` 是判定窗口；存活探测为假走进程失联分支；失败后释放并发槽位。