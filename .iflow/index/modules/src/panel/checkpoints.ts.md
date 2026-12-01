## Responsibility
实现每会话 shadow-git 仓库的快照捕获、树/提交写入、SHA 重写与目录大小统计。
## Coupled files
被 src/panel/checkpoint-service.ts 使用；无仓库内导入。
## Contract
导出 CheckpointLog、CheckpointManager；提供 ensureReady、captureTurn、rewriteKeptShas、dirSizeBytes、safeSessionId。
## Invariants
使用 --git-dir + --work-tree 的 bare shadow repo；每次 git 调用异步且带超时；不触碰用户 .git。