# SuperBatchGroups.tsx

## Responsibility
看板「按波次」视图：运行组 → 波次 → 子会话行。两级展开；数据来自 shared/super-board.ts 的纯聚合结果。

## Coupled files
- `webview/src/components/ui.tsx`
- `webview/src/i18n.ts`
- `shared/super-board.ts`

## Contract
导出 `SuperBatchGroups`。组用 DisclosureButton 折叠；波次仅作分层标题不可折叠；子会话行沿用 SuperSessionRow 单选展开。

## Invariants
所有 chip 带 `shrink-0` 与 `max-[380px]:hidden`（或 truncate）。状态三重编码：图标 + 中文文案 + 颜色。缺失字段自然降级。
