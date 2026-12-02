## Responsibility
看板「诊断」视图：跨子会话诊断事件时间线。

## Coupled files
依赖 `../../../shared/super-board`、`../format`、`../i18n`、`./ui`、`react`、`lucide-react`。

## Contract
导出 `SuperDiagnosticTimeline`；内部含 DiagnosticEntry、LEVEL_VISUAL、formatEventClock。

## Invariants
事件顺序由 collectSuperBoardDiagnosticTimeline 决定，组件只呈现；detail 用 DisclosureButton 就地展开；事件消息与 detail 不过 t()。