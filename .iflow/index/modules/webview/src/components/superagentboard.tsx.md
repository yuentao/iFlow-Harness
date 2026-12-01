## Responsibility
Super Agent 看板。展示 sessions/waves/diagnostics 视图；含时间线、状态视觉、QQ 任务标签与操作 pending。
## Coupled files
`webview/src/components/QuestionBody.tsx`。另依赖 shared messages、store、i18n、ui。
## Contract
导出 SuperAgentBoard、shortBranch、shortSuperSessionDescription；定义 BoardView、STATUS_VISUAL、SuperTimeline 等。
## Invariants
时间线由 deriveSuperTimeline 派生；操作 pending 带超时清理；shortBranch 使用 iflow/super/ 前缀。