## Responsibility
QQ 机器人跨窗口单活租约纯逻辑：过期判断、接管、续约与释放。
## Coupled files
`src/qq/lease-host.ts` 将宿主 `globalState` 适配为租约存储。
## Contract
导出 `QQ_LEASE_KEY`、`QQ_LEASE_TTL_MS`、`QQ_LEASE_HEARTBEAT_MS`、`createQqLeaseController`；存储接口为 `get`/`set`。
## Invariants
写入后回读校验 owner；release 只删自己的租约；TTL 15s、心跳 5s；PID 探活失败视为失效。