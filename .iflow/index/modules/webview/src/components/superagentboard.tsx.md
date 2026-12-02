# webview/src/components/SuperAgentBoard.tsx

## Responsibility
Super Agent 看板：会话/波次/诊断三视图、时间线渲染与每会话动作。

## Coupled files
- `webview/src/store.ts`
- `webview/src/components/QuestionBody.tsx`
- `shared/messages.ts`

## Contract
- 导出 `SuperAgentBoard({ ... })`、`shortBranch(branch)`、`shortSuperSessionDescription(session)`。
- `BoardView` 取 `sessions`、`waves`、`diagnostics`。
- 会话数据来自 `SuperSessionUi`。

## Invariants
