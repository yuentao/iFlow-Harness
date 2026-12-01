## Responsibility
覆盖 SuperAgentManager 自动集成与 merge 会话。覆盖备份目录、merge-noop 与清理。

## Coupled files

## Contract
验证 commit 后触发 merge 请求。验证 spawnMerge 创建合并会话。验证 merge-noop 与 cleanup 行为。

## Invariants
merge 请求包含分支名。备份根由 setMergeBackupRootForTests 注入。合并会话使用独立 client。