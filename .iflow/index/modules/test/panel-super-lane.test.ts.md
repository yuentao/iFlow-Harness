## Responsibility
覆盖 Super Agent 单车道仲裁与迟到结论：5 条宿主自动回合队列按优先级+轮转游标取任务；已清理/合并释放子会话的迟到汇报落为 sticky 提示。

## Coupled files
ChatPanel、PanelServices、SuperReport、SuperSessionUi、vscode-stub。

## Contract
卡住队列只占一拍；既有互斥门控与 mainLane 申领释放不变；迟到结论以已归档子会话的迟到结论提示。

## Invariants
不伪造活跃子会话实时汇报；pendingSuperReportPrompts 按 mainSessionId 记录；store.getState().blocks 可见。