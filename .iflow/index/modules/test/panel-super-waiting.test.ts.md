## Responsibility
覆盖宿主侧等待子会话汇报期行为：面板显示忙碌、状态不变、可继续发消息、拒绝新会话、排队汇报不丢。

## Coupled files
`src/panel/panel.js`、`shared/messages.js`、`shared/super-agent.js`、`test/vscode-stub.js`。

## Contract
用 FakeManager 与内存 ExtensionContext 驱动 `ChatPanel.handleWebviewMessage` 的 `sendPrompt`、`newSession` 分支。

## Invariants
等待期用正交 `superWaiting` 标记表示忙碌；`status` 不改成 streaming；`mainSessionFree()` 不被永久占死。