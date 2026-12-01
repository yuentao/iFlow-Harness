## Responsibility
定向回归：附件 base64 合法性、自动压缩按会话归属、审批/提问回包按 id 路由。
## Coupled files
src/panel/panel.js, test/vscode-stub.js, shared/messages.js
## Contract
覆盖 stageDroppedFiles、maybeAutoCompressOnIdle、handleApprovalResponse、handleQuestionAnswers。
## Invariants
自动压缩按 sessionId 隔离；审批与提问只解析对应 id；base64 缺失填充可处理。