## Responsibility
消息流渲染：按块类型渲染文本/工具/子代理/卡片，含复制、折叠、工具输出详情与展现在此。

## Coupled files
- `webview/src/components/InitIndexCard.tsx`
- `webview/src/components/Markdown.tsx`
- `shared/messages.ts`

## Contract
- 导出 `MessageList()`；导出 `BlockView`、`BlockChrome`、`pickStreamingNotice`。
- 工具展示映射由 `TOOL_PRESENTATIONS` 与 `toolPresentation()` 决定。

## Invariants