# test/tool-diff-revert.test.ts

## Responsibility
以磁盘写入为证据，覆盖工具级单文件回退、回合文件回退与 hunk 选择性应用三条恢复路径。

## Coupled files
- `src/panel/tool-diff-service.ts`
- `shared/hunks.ts`
- `shared/turn-changes.ts`
- `shared/messages.ts`

## Contract
驱动真实 `ToolDiffService`，仅桩 `vscode.workspace.fs.writeFile` 与文档接口，断言写入调用与落盘字节；使用 `computeHunks`/`replayHunks` 校验选择性恢复。

## Invariants
回退通过 `vscode.workspace.fs.writeFile` 写入；受保护路径不无条件写盘；新建文件（oldText 为 null）回退后不残留新内容。
