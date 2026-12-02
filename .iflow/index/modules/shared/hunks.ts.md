## Responsibility
结构化工具 diff 的逐 hunk 保留/回退（纯函数）；同时为 DiffView 提供行级 LCS 对齐。

## Coupled files
`shared/messages.ts`

## Contract
导出 `HUNK_MAX`、`diffRows`、`computeHunks`、`replayHunks`。`computeHunks` 超过阈值时返回 `null`。

## Invariants
回放只从完整 `oldText` 出发叠加保留 hunk，不做磁盘内容模糊补丁。
UI 渲染与回放共用同一 `diffRows`，避免 hunk 头与行错位。
