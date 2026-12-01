## Responsibility
轮次级 checkpoint 的纯 reducer 与磁盘索引的序列化、解析与保留规划。

## Coupled files
- shared/messages.ts — CheckpointUi 类型与 normalizeUserPromptText。

## Contract
导出 upsertCheckpoint、pruneCheckpointsForBlocks、reanchorCheckpoints、planCheckpointRetention 及索引序列化/解析。

## Invariants
每轮一个 checkpoint，以用户块 id 为锚；reducer 不可变，返回新数组；标签取首行并截断到 30 字符。
