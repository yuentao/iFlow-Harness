## Responsibility
委派成功时子会话飞入看板的一次性动效层。

## Coupled files
依赖 `react`、`react-dom`（createPortal）、`lucide-react`、`../../../shared/super-agent`、`./ui`。

## Contract
导出 `SuperDelegationFly` 与 `DELEGATION_ORIGIN_ATTR = "data-super-delegation-origin"`。

## Invariants
以 superSessions 新增 id 为触发信号并跳过 restored 子会话；整批只合成一个飞入体；portal 到 body，播完即卸载并清定时器。