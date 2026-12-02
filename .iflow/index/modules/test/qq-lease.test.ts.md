## Responsibility
`shared/qq-lease.js` 单活租约的单元测试：同机器人判定、过期边界、抢租约与续约、控制器行为。

## Coupled files
`shared/qq-lease.js`

## Contract
导入 `canRenew`、`chooseOwner`、`createQqLeaseController`、`isLeaseExpired`、`isSameBot`、`QqLeaseController`、`QQ_LEASE_TTL_MS`、`shouldTakeLease`。

## Invariants
`isSameBot` 按 appId trim 后严格相等，空 appId 不算同一机器人。无租约视为过期，TTL 边界内仍有效。