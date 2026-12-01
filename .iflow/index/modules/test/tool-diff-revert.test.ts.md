## Responsibility
验证 ToolDiffService 单文件回退、回合文件回退与 hunk 选择落盘。
## Coupled files
src/panel/tool-diff-service.js、shared/hunks.js、shared/turn-changes.js、shared/messages.js
## Contract
覆盖 revertToolDiff、revertTurnFile、applyHunkSelection 及保护条件。
## Invariants
回退经 workspace.fs.writeFile 写盘；磁盘字节与预期一致；保护条件阻止无条件写入。