## Responsibility
验证检查点：UI 列表 upsert/prune/reanchor、index 序列化与保留计划、CheckpointManager 真实 git 捕获、体积裁剪与根目录解析。

## Coupled files
`src/panel/checkpoints.ts`、`shared/messages.ts`

## Contract
导出无；覆盖 CheckpointUi 辅助、checkpointLabelFromText、upsertCheckpoint、pruneCheckpointsForBlocks、reanchorCheckpoints、serializeCheckpointIndex、parseCheckpointIndex、planCheckpointRetention、CheckpointManager 各方法。

## Invariants
无 git 时真实 git 用例以 it.skip 跳过。IFLOW_HOME 或临时目录隔离，不触碰开发机状态。