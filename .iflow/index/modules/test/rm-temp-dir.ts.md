## Responsibility
提供 `rmTempDir`，在 Windows 临时目录删除遇文件锁时指数退避重试。

## Coupled files
无本地耦合文件；依赖 `node:fs/promises`。

## Contract
`rmTempDir(dir: string): Promise<void>` 在 8s 截止前重试，延迟从 50ms 翻倍至 500ms。

## Invariants
仅重试 `EBUSY`、`EPERM`、`ENOTEMPTY`、`EEXIST`；超时抛最后错误，不静默吞失败。