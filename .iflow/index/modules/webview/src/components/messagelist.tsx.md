## Responsibility
消息流列表；渲染块、工具卡、子代理卡与流式提示。
## Coupled files
- webview/src/components/InitIndexCard.tsx
- webview/src/components/Markdown.tsx
## Contract
导出 `BlockChrome`、`BlockView`、`pickStreamingNotice`、`MessageList`。
## Invariants
工具输出超过显示上限时截断；复制反馈 2 秒后复位。