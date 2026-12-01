## Responsibility
`/init` 索引进度卡片。展示进行中、跳过、完成、失败状态与阶段行。提供 `useInitIndexProgress` 订阅进度。

## Coupled files
- `webview/src/components/MessageList.tsx`：渲染该卡片。

## Contract
导出 `InitIndexCard` 与 `useInitIndexProgress`。接受可选 `progress` prop；未传时订阅 host 消息。按 `sessionId` 重置进度。

## Invariants
完成态常驻显示。失败态保留。进度百分比不超过 100。计数短语交给 chip。