## Responsibility
消息列表与块渲染。渲染工具卡、子代理卡、状态 chip、输出详情与 Markdown。处理复制反馈与流式通知。

## Coupled files
- `webview/src/components/InitIndexCard.tsx`：init 卡片由该列表渲染。

## Contract
导出 `MessageList`、`BlockView`、`BlockChrome`、`pickStreamingNotice`。`BlockView` 按块类型分发。工具名映射到展示配置。

## Invariants
工具输出超过上限时截断。子代理可见步骤为 4。复制反馈 2000ms 后复位。流式状态影响子代理卡。