## Responsibility
复现脚本：延迟后返回 cancelled 权限结果（模拟审批超时），观察 session/prompt 是否仍能收敛。

## Coupled files
无已验证的同批依赖。

## Contract
REPRO_DELAY_MS 默认 8000；REPRO_WATCHDOG_MS 默认 120000；IFLOW_CLI_ENTRY 覆盖入口；promptTimeoutMs 设为 0。

## Invariants
看门狗到期前必须报告 prompt 是否 settle；缺少 vendored CLI 时以退出码 2 结束。
