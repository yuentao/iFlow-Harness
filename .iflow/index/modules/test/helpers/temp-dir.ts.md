## Responsibility
提供测试临时目录清理辅助，使用有界重试与只读位兜底，最终失败抛错。
## Coupled files
依赖 `node:fs/promises`、`node:path`；口径对齐 `src/panel/worktree.ts` 的 `removeDirectoryWithRetry`。
## Contract
导出 `removeTempDir(target)`；路径消失即成功；`ENOENT` 复核视为已删除；重试耗尽抛出真实错误。
## Invariants
只对 `EPERM`/`EBUSY`/`ENOTEMPTY` 退避；退避序列与总预算有界；删除前清只读位且不跟随符号链接。