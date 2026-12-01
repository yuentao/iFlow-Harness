## Responsibility
看板「按波次」视图：运行组 → 波次 → 子会话行，两级展开。

## Coupled files
`shared/super-board.ts` 提供聚合数据与类型。

## Contract
导出 `SuperBatchGroups`；使用 `SuperBoardCounts`、`SuperBoardGroup` 等类型。

## Invariants
组可折叠，波次仅分层标题；窄屏 chip 用 `shrink-0` 或隐藏。