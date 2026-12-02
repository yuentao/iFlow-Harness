## Responsibility
端到端验证 ChatPanel 附件流程：user turn 写入 prompt、附件块头与图片说明进入 store/历史。

## Coupled files
`src/panel/panel.ts`, `shared/messages.ts`, `test/vscode-stub.ts`

## Contract
使用 `ChatPanel` 与 `PanelServices` 假上下文；依赖 `AGENT_ATTACHMENT_HEADER` 与 `hasAgentAttachmentBlock` 断言。

## Invariants
spawn 被 mock 返回固定 id；`regenerate` 消息复用既有 turn 文本。
