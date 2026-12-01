## Responsibility
每个会话一个 shadow-git 仓库。按清理后的 session id 隔离仓库目录。

## Coupled files
- src/panel/checkpoint-service.ts

## Contract
导出 CheckpointManager 与 CheckpointLog。用 add -A、write-tree、commit-tree 捕获轮次。

## Invariants
不打开用户自有仓库。git 调用异步、带超时与 windowsHide。git 缺失时禁用该会话。