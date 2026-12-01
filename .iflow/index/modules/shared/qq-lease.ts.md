## Responsibility
QQ 机器人跨窗口单活租约的纯逻辑：判定、获取、续约、释放。
## Coupled files
`src/qq/lease-host.ts` 把 `globalState` 适配为租约存储。
## Contract
导出 `QQ_LEASE_KEY`、TTL/心跳常量、`shouldTakeLease`、`canRenew`、`createQqLeaseController` 等。
## Invariants
TTL 15s、心跳 5s；写入后回读校验 owner；释放只删自己的租约。