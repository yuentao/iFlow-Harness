## Responsibility
回归测试：用户回答 `_iflow/user/questions` 问答卡后，关联的 `ask_user_question` 工具卡必须标为已完成，而非被回合末清扫误标为 failed。

## Coupled files
调用 `shared/session-state` 的 `applySessionUpdate`、`completePrompt`、`closeOpenToolBlocks`；`shared/messages` 提供 `initialSessionState`/`SessionState`；`src/acp/protocol` 提供 `SessionNotification`。

## Contract
构造 `tool_call(pending)` 帧（`toolName: "ask_user_question"`, `kind: "other"`, `status: "pending"`），应用更新后断言工具块状态为已完成。

## Invariants
CLI 对 `ask_user_question` 在 in_progress/completed/failed 三次 sendUpdate 之前提前返回，宿主收不到终态帧；修复落在 reducer 层。问答卡的 wire 请求只含 `sessionId` + `questions`，无 toolCallId。
