## Responsibility
为 revertToolDiff、revertTurnFile、applyHunkSelection 提供落盘级证据：断言 writeFile 调用与磁盘最终字节。

## Coupled files
src/panel/tool-diff-service.ts、shared/hunks.ts、shared/turn-changes.ts、shared/messages.ts

## Contract
驱动真实 ToolDiffService，只 stub vscode 的 workspace.fs 与 textDocuments 边缘；含写入并非无条件执行的保护用例。

## Invariants
写入统一走 `vscode.workspace.fs.writeFile` 以保持文件监听一致；临时目录与文件在用例前后建立并清理。
