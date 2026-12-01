## Responsibility
覆盖 SuperAgentManager 的停滞看门狗与子会话失败归一。

## Coupled files
依赖 SuperAgentManager、SUPER_STALL_WATCHDOG_RUNNING_MS、AcpClient、SuperReport 等符号。

## Contract
用 WatchdogFakeClient 模拟 hang/complete，临时目录隔离。

## Invariants
进程失联或长时间无更新判失败；有心跳的慢任务不被误杀。