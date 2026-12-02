## Responsibility
看板「按波次」视图：运行组 → 波次 → 子会话行，含用量与状态汇总。

## Coupled files
依赖 `../../../shared/super-board` 类型、`./ui`、`../i18n`、`react`、`lucide-react`。

## Contract
导出 `SuperBatchGroups`；内部含 formatBoardClock、rangeText、formatBoardTokens、formatBoardCost、UsageSummary、StatusChips、WaveHeader。

## Invariants
两级展开：组可折叠、波次只是分层标题；chip 带 shrink-0 与 max-[380px]:hidden；状态图标+文案+颜色三重编码。