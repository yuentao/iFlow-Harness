# SuperDelegationFly.tsx

## Responsibility
委派成功 → 飞入看板的一次性动效。以权威的 `superSessions` 新增 id 为触发信号；整批合成单个飞入体。

## Coupled files
- `webview/src/components/ui.tsx`
- `shared/super-agent.ts`
- `webview/src/components/SuperDirectiveCard.tsx`

## Contract
导出 `SuperDelegationFly` 与 `DELEGATION_ORIGIN_ATTR = "data-super-delegation-origin"`。起点为最近一张带该属性的委派卡，终点为目标元素矩形中心。

## Invariants
`restored: true` 的历史子会话跳过；`aria-hidden` + `pointer-events: none`；portal 到 document.body；播完即卸载并清定时器；尊重 reduced motion。
