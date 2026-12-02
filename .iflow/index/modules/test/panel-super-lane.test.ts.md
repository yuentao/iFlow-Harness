## Responsibility
宿主侧测试：Super Agent 单车道仲裁与已归档子会话迟到结论。

## Coupled files
导入 ../src/panel/panel.js、../shared/super-agent.js、./vscode-stub.js。

## Contract
覆盖队列仲裁、mainLane 申领释放、待投递汇报、归档子会话 sticky 提示。

## Invariants
断言五队列按优先级+轮转、卡住队列只占一拍、迟到汇报不伪造成实时汇报。