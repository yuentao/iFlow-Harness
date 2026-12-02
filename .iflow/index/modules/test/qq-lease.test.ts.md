## Responsibility
覆盖 QQ 单活租约的判定、选择、过期与控制器行为。

## Coupled files
`shared/qq-lease.js`、`vitest`。

## Contract
断言 `isSameBot`、`isLeaseExpired`、`canRenew`、`chooseOwner`、`shouldTakeLease` 与 `createQqLeaseController`。

## Invariants
`appId` trim 后严格相等；空 `appId` 不算同一机器人；无租约视为过期；TTL 边界内仍有效；控制器仅在应持有时续租/写入。