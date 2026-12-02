## Responsibility
`rmTempDir` 删除临时目录，对 Windows 上的文件锁竞态错误做指数退避重试。

## Coupled files
无。

## Contract
`export async function rmTempDir(dir: string): Promise<void>`；调用 `fs/promises.rm` 带 `recursive`、`force`。

## Invariants
