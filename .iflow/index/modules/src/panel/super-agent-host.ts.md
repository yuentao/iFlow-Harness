## Responsibility
Super Agent 宿主：派发、残留确认与丢弃、重试、归档、回调接线与自动轮次处理。

## Coupled files
`src/panel/store.ts`、`src/panel/qqbot-host.ts`、`shared/messages.ts`

## Contract
导出 `SuperAgentHost`、`SuperAgentHostCallbacks`、`dispatchOutcome` 及派发结果类型；通过 `vscode.l10n.t` 输出确认文案。

## Invariants
归档报告上限 480 字符；派发模型探测超时 4000ms；计划复用窗口 60000ms；工作区 profile 键为 `iflow.workspaceActiveProfile`。