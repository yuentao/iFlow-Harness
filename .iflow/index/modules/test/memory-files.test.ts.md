## Responsibility
覆盖 `src/memory/files` 的事实追加、解析、删除与原子写。

## Coupled files
仅用 `node:fs`、`node:os`、`node:path` 的临时目录与符号链接。

## Contract
`appendFact` 创建或续接 `MEMORY_MARKER` 区块；`isWithin` 校验路径归属。

## Invariants
新事实插在下一个标题之前；空事实不改动文件；写入为原子操作。