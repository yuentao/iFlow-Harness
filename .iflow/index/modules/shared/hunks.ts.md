## Responsibility
对结构化工具 diff 做行级 LCS、分块及按块保留/回退。

## Coupled files
从同目录 `messages` 导入 `DiffHunkUi`；与 `DiffView` 共享行对齐。

## Contract
导出 `HUNK_MAX`、`DiffOp`、`diffRows`、`computeHunks`、`replayHunks`。

## Invariants
纯函数；同一模块用于 webview 与 Extension Host；超过 200 块由调用方降级。