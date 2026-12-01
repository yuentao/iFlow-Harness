## Responsibility
测试临时目录清理；有界重试并清除只读位。

## Coupled files
src/panel/worktree.ts 的 removeDirectoryWithRetry 为口径参考。

## Contract
导出 removeTempDir；对 EPERM、EBUSY、ENOTEMPTY 退避重试。

## Invariants
删除后用 lstat 复核；ENOENT 视为已删除；重试耗尽抛真实错误。