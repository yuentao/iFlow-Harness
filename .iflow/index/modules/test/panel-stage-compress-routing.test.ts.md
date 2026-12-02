## Responsibility
定向回归：附件 base64 合法性、自动压缩按会话归属、审批/提问回包按 id 路由。

## Coupled files
导入 ../src/panel/panel.js、../shared/messages.js、./vscode-stub.js。

## Contract
覆盖 stageDroppedFiles、handleWebviewMessage、handleApprovalResponse、handleQuestionAnswers。

## Invariants
断言 base64 写入有效、压缩调用按会话隔离、审批/提问回包不串台。