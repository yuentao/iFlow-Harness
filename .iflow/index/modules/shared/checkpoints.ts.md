## Responsibility
回合级检查点的纯 reducer 与索引序列化/解析逻辑。

## Coupled files
`shared/messages.ts`

## Contract
导出 `CHECKPOINT_LABEL_MAX_CHARS`、`checkpointLabelFromText`、`upsertCheckpoint`、`pruneCheckpointsForBlocks`、`reanchorCheckpoints`、`serializeCheckpointIndex`、`parseCheckpointIndex`、`planCheckpointRetention`。

## Invariants
以用户块 `userBlockId` 为锚点；操作不可变并返回新数组；标签取首行并截断至 30 字符。