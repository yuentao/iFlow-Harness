## Responsibility
Super Agent 单车道仲裁与迟到结论测试：5 条自动回合队列按明确优先级加轮转游标取任务；已归档子会话的迟到汇报以 sticky 提示呈现。

## Coupled files
`src/panel/panel.js`、`shared/super-agent.js`、`test/vscode-stub.js`

## Contract
以 `FakeManager` 与 `SuperSessionUi`/`SuperReport` 假数据驱动，断言 `pendingSuperReportPrompts`、toast 文案与 `store.getState().blocks`。

## Invariants