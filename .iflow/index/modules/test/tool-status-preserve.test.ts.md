# test/tool-status-preserve.test.ts

## Responsibility
回归验证不带 `status` 的 `tool_call_update` 不会把已终态工具块回退为 pending。

## Coupled files
- `shared/session-state.ts`
- `shared/messages.ts`
- `src/acp/protocol.ts`

## Contract
构造 `SessionNotification` 序列，经 `applySessionUpdate` 合并后读取工具块 `status`，并检查 `closeOpenToolBlocks` 与 `completePrompt` 的收尾行为。

## Invariants
仅当 update 显式带 status 时覆盖；缺省时保留既有状态；新块无任何状态才默认 pending。
