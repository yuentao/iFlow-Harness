## Responsibility
`/init` 索引进度卡片，由 `MessageList` 在 init 轮次消息流内渲染。合并进行中/跳过/完成/失败四种状态。

## Coupled files
- `webview/src/components/ui.tsx`
- `shared/messages.ts`

## Contract
- 导出 `useInitIndexProgress()`：订阅 `initIndexProgress` 主机消息并随 sessionId 重置。
- 导出 `InitIndexCard({ progress? })`：`progress` prop 可注入以避免按需挂载漏消息。

## Invariants