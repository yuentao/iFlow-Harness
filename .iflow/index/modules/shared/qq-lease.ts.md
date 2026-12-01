## Responsibility
QQ 机器人跨窗口单活租约纯逻辑：判定、抢占、续约、释放。
## Coupled files
`src/qq/lease-host.ts` 适配 globalState；`src/qq/service.ts` 使用租约。
## Contract
导出 `QQ_LEASE_KEY`、`QQ_LEASE_TTL_MS`、`QQ_LEASE_HEARTBEAT_MS`、`createQqLeaseController`。
## Invariants
写入后回读自校验 owner；release 只删自己的租约。