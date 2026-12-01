## Responsibility
回归测试转录块规范化与「查看实时进度」不再白屏。

## Coupled files

## Contract
覆盖 `sanitizeTranscriptBlocks` 修补/丢弃语义及 store 入站渲染。

## Invariants
缺 `text` 补空串；缺 `entries`/`items` 补空数组；合法块保持同一引用。