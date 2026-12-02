## Responsibility
覆盖 ChatPanel 的编辑后重发与 regenerate 流程，验证 checkpoint 恢复和 prompt 回填。

## Coupled files
`src/panel/panel.ts`、`shared/messages.ts`、`test/vscode-stub.ts`

## Contract
发送两轮消息后编辑首条用户消息并触发 regenerate；断言 prompt 调用、AGENT_ATTACHMENT_HEADER 与 confirmAndRestoreCheckpointFiles。

## Invariants
第二次 sendPrompt 分派为子会话；backfill 出现在第二次 prompt；confirmAndRestoreCheckpointFiles 被 spy。