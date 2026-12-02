## Responsibility
覆盖 ChatPanel 发送队列：sendPrompt 入队与串行回填、超流体子会话状态报告、cancelAll 取消。

## Coupled files
`src/panel/panel.ts`、`shared/messages.js`、`test/vscode-stub.js`

## Contract
用临时 storageDir 与假 watchers 构造 PanelServices；断言 calls、queue、toasts 与 postToWebview 输出。

## Invariants
恢复与取消路径不得丢失排队意图；子会话状态报告只回填一次。