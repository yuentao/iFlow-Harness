## Responsibility
提供 Windows 临时目录删除重试工具 rmTempDir。

## Coupled files

## Contract
导出 async function rmTempDir(dir: string): Promise<void>；对 EBUSY/EPERM/ENOTEMPTY/EEXIST 指数退避重试。

## Invariants
超时后抛最后错误；不静默吞真实失败；退避上限 500ms。