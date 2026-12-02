# SuperDiagnosticTimeline.tsx

## Responsibility
看板「诊断」视图：跨子会话诊断事件时间线，展示时间 / 事件类型 / 级别 / 一句话消息。

## Coupled files
- `webview/src/components/ui.tsx`
- `webview/src/i18n.ts`
- `webview/src/format.ts`
- `shared/super-board.ts`

## Contract
导出 `SuperDiagnosticTimeline`。有 `detail` 时用 DisclosureButton 就地展开，不弹 portal。级别映射为图标 + 文案 + 文字色调。

## Invariants
事件由 `shared/super-board.ts` 的 `collectSuperBoardDiagnosticTimeline` 汇总并按时间倒序稳定排序。事件消息与 detail 是原文，绝不过 i18n 字典。
