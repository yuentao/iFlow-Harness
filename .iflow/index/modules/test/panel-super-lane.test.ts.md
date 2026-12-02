## Responsibility

宿主侧回归测试：Super Agent 单车道仲裁与迟到结论落地看板。

## Coupled files

`src/panel/panel.ts`
`shared/super-agent.ts`
`test/vscode-stub.ts`

## Contract

覆盖统一仲裁点按明确优先级加轮转游标取任务。断言已归档子会话的迟到汇报以 sticky 提示展示。

## Invariants

卡住的队列只占一拍、不永久挡住其余队列。既有互斥门控与 mainLane 申领释放保持不变。
