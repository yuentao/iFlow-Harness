## Responsibility
QQ 机器人跨窗口单活租约的纯逻辑：过期/接管/续约判定与控制器工厂，存储由宿主适配。

## Coupled files
`shared/qq-lease.ts`
`src/qq/lease-host.ts`

## Contract
导出 `QQ_LEASE_KEY`、`QQ_LEASE_TTL_MS`（15s）、`QQ_LEASE_HEARTBEAT_MS`（5s）、`createQqLeaseController`、`shouldTakeLease`、`canRenew`、`chooseOwner`、`defaultQqPidProbe` 及 `QqLeaseStore` 接口。

## Invariants
写入后必须回读自校验 owner；release 只删自己的租约。任一 PID 探活异常均按进程已退出处理。