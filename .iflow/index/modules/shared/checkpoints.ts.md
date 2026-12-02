# shared/checkpoints.ts

## Responsibility
M3 P0-1 轮级检查点的纯 reducer 与 JSON 索引读写：每个用户轮次一个检查点。

## Coupled files

## Contract
- `upsertCheckpoint` / `pruneCheckpointsForBlocks` / `reanchorCheckpoints` / `planCheckpointRetention`: 不可变数组操作，按 `userBlockId` 锚定。
- `serializeCheckpointIndex` / `parseCheckpointIndex`: 索引文件读写，序列化带 schema 版本。
- `checkpointLabelFromText`: 取提示词首行，超 30 字符截断加省略号。

## Invariants
