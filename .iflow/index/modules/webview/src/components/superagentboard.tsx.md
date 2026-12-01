## Responsibility
Super Agent 看板：会话/波次/诊断视图、时间线、QQ 任务标签、失败状态与操作锁。
## Coupled files
使用 `webview/src/components/QuestionBody.tsx` 渲染提问；依赖 `webview/src/store` 的 `useChat`。
## Contract
导出 `SuperAgentBoard`、`shortBranch`、`shortSuperSessionDescription`；视图类型 `BoardView` 为 `sessions`/`waves`/`diagnostics`。
## Invariants
时间线节点由 `deriveSuperTimeline` 派生；操作锁用 `useSuperActionPending`；分支名去掉 `iflow/super/` 前缀。