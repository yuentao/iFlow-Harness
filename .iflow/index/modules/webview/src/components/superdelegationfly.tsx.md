## Responsibility
委派成功后把看板图标飞入的一次性动效，按新增 `superSessions` id 触发。

## Coupled files
`webview/src/components/SuperDirectiveCard.tsx` 提供起点标记。

## Contract
导出 `DELEGATION_ORIGIN_ATTR` 与 `SuperDelegationFly`；使用 `createPortal` 挂到 `document.body`。

## Invariants
同一时刻最多一个飞入体；`restored: true` 跳过；卸载清定时器。