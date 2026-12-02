## Responsibility
测试临时目录清理辅助：有界重试 + 只读位兜底，重试耗尽仍失败则抛出真实错误。

## Coupled files
`src/panel/worktree.ts`（`removeDirectoryWithRetry` 口径对齐源）、`node:fs/promises`、`node:path`。

## Contract
导出 `removeTempDir(target: string): Promise<void>`。内部使用 `RETRY_DELAYS_MS`、`RETRY_BUDGET_MS`、`TRANSIENT_CODES`。

## Invariants
仅对 `EPERM`/`EBUSY`/`ENOTEMPTY` 退避重试。每次删除后用 `lstat` 复核路径消失。不跟随符号链接。不吞错，无 swallow 选项。