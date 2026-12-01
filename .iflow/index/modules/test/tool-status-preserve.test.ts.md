## Responsibility
回归：不带 status 的 tool_call_update 不得把已处于终态的工具块回退为 pending。

## Coupled files
shared/session-state.ts、shared/messages.ts、src/acp/protocol.ts

## Contract
断言只有 update 显式带 status 才覆盖；缺省时保留既有状态；仅新建块且无任何状态时才默认 pending。

## Invariants
覆盖 applySessionUpdate、closeOpenToolBlocks、completePrompt；含子代理嵌套工具块与回合末僵尸清扫用例。
