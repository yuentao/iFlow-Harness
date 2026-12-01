## Responsibility
验证 Composer 输入历史的上下键切换。

## Coupled files

## Contract
用 SessionState.blocks 构造 prompts；触发 keydown；断言 textarea 内容变化。

## Invariants
历史来自当前会话的 user 文本；上下键遍历 prompts；不修改 store 的 send/notify mock。