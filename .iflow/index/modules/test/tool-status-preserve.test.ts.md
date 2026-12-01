## Responsibility
回归工具块状态：不带 status 的 tool_call_update 不得把终态回退为 pending。
## Coupled files
shared/session-state.js、shared/messages.js、src/acp/protocol.js
## Contract
覆盖 applySessionUpdate、closeOpenToolBlocks、completePrompt 对工具状态的处理。
## Invariants
仅显式 status 覆盖；缺省保留既有状态；新建无状态块才默认 pending；终态不被僵尸清扫改写。