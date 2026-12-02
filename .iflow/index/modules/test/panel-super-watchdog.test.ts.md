## Responsibility
验证 `SuperAgentManager` 停滞看门狗：进程存活但无事件时判失败、心跳时误杀不触发、失联分支与清理。

## Coupled files
- `src/panel/super-agent.ts`
- `src/acp/client.ts`
- `src/acp/protocol.ts`
- `shared/super-agent.ts`

## Contract
`WatchdogFakeClient` 实现 `AcpClientCallbacks` 表面；用 `stallMs`、`SUPER_STALL_WATCHDOG_RUNNING_MS`、`spawn` 与 `waitFor` 断言状态。

## Invariants
非 git 仓库走目录隔离；心跳活跃时不判卡死；排队会话在槽位释放后继续。