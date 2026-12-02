## Responsibility
验证 Super Agent board 的“查看实时操作”对话框、工具卡、驱逐/恢复与合并 UI。

## Coupled files
`shared/messages.js`、`shared/super-agent.js`、`webview/src/components/SuperAgentBoard`、`webview/src/components/MessageList`。

## Contract
jsdom 渲染 SuperAgentBoard 与 BlockView，按文案点击按钮并检查角色、chip 与卡片结构。

## Invariants
对话框含关闭按钮；工具卡支持展开/折叠；驱逐块与恢复块按状态展示。