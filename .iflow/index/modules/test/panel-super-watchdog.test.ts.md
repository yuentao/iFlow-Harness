## Responsibility
验证 SuperAgentManager 卡死看门狗：进程存活但在途 prompt 无事件时按 SUPER_STALL_WATCHDOG_RUNNING_MS 判失败，有心跳不误杀。

## Coupled files
- src/panel/super-agent.ts
- src/acp/client.ts
- src/acp/protocol.ts
- shared/super-agent.ts

## Contract
WatchdogFakeClient 控制 prompt 挂起、心跳与存活探测；waitFor 轮询断言会话终态与清理结果。

## Invariants
持续 session/update 心跳时不判卡死；失联与卡死都收敛到 failed 并释放槽位。
