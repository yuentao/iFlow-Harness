## Responsibility
回归：回答 `_iflow/user/questions` 后，ask_user_question 工具卡不得被标为失败。
## Coupled files
`shared/session-state.ts`, `shared/messages.ts`, `src/acp/protocol.ts`
## Contract
覆盖 applySessionUpdate、completePrompt、closeOpenToolBlocks 的问答卡状态。
## Invariants
CLI 对 ask_user_question 只发 pending 帧；修复放在 reducer。