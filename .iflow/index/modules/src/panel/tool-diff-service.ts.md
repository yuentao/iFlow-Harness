## Responsibility
工具编辑差异的定位、展示、还原与逐 hunk 回退，供面板 diff 视图使用。

## Coupled files
`src/panel/panel.ts`, `shared/hunks.ts`, `shared/turn-changes.ts`, `shared/messages.ts`, `src/acp/jsonrpc.ts`

## Contract
导出 `ToolDiffService` 与 `ToolDiffServiceDeps`；依赖 `computeHunks`/`replayHunks`、`collectTurnToolBlocks`、`snapshotEditDiff`。

## Invariants
文件定位优先 preSnapshot；回退按 hunk 逐条重放，仅最新轮次允许评审。