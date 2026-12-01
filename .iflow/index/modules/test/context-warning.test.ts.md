## Responsibility
验证 ChatPanel 的上下文占用告警、toast 与 dismissToast 行为。
## Coupled files
`src/panel/panel.js`、`shared/messages.js`、`test/vscode-stub.js`。
## Contract
覆盖 evaluateContextWarning、postToWebview、store.getState 与 SessionUsageUi 输入。
## Invariants
告警读取 usage.inputTokens；测试使用临时 storageDir，不依赖真实扩展状态。