## Responsibility
结构化工具 diff 的按 hunk 保留/回退纯函数。

## Coupled files
依赖 `shared/messages.js` 的 `DiffHunkUi` 类型。

## Contract
导出 `HUNK_MAX`、`diffRows`、`computeHunks`、`replayHunks`。

## Invariants
超过 200 个 hunk 时调用方降级为整文件回退；UI 与回放共用同一 LCS。