## Responsibility
回归：用户回答问答卡后，ask_user_question 工具卡不得被回合末清扫标成失败。

## Coupled files
shared/session-state.ts
shared/messages.ts
src/acp/protocol.ts

## Contract
用 tool_call(pending) 帧复现；CLI 对 ask_user_question 提前返回，不发任何终态帧。

## Invariants
答完问卡后该工具卡状态为已完成；closeOpenToolBlocks 不得将其判为 failed。
