## Responsibility
轮次级检查点纯函数归约器与索引序列化模块，按用户块稳定 id 锚定检查点。

## Coupled files
无已验证同仓路径（仅导入 ./messages.js 的 CheckpointUi 与 normalizeUserPromptText）。

## Contract
导出 CHECKPOINT_LABEL_MAX_CHARS(30)、upsertCheckpoint、pruneCheckpointsForBlocks 等索引与裁剪函数。

## Invariants
upsertCheckpoint 不可变返回新数组；pruneCheckpointsForBlocks 仅保留存活 user 块对应项。