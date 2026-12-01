## Responsibility
看板「诊断」视图：跨子会话诊断事件时间线，按时间倒序呈现。

## Coupled files
`shared/super-board.ts` 提供诊断时间线类型与汇总。

## Contract
导出 `SuperDiagnosticTimeline`；事件类型走 `t()`，消息与 detail 保留原文。

## Invariants
级别三重编码：图标形状 + 中文文案 + 颜色；detail 就地展开。