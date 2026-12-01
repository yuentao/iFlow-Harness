## Responsibility
验证 checkpoint UI 纯函数与 CheckpointManager 的快照、重锚和保留行为。

## Coupled files
依赖 vitest 与 node 内置模块；覆盖 CheckpointManager 与 CheckpointUi 契约。

## Contract
覆盖 upsertCheckpoint、pruneCheckpointsForBlocks、reanchorCheckpoints、序列化与保留计划。

## Invariants
同一 userBlockId/turnIndex 的 checkpoint 更新不重复；缺失 block 的 checkpoint 被裁剪。