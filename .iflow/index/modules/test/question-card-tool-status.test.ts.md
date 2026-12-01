## Responsibility
回归：用户回答问答卡后，ask_user_question 关联的工具卡不得被标成失败。

## Coupled files
shared/session-state、shared/messages、src/acp/protocol

## Contract
用 pending 的 tool_call 帧驱动 applySessionUpdate，再经 completePrompt / closeOpenToolBlocks，断言卡片状态为已完成。

## Invariants
CLI 对 ask_user_question 不发终态帧；问答题 wire 请求无 toolCallId，故修在 reducer 层。