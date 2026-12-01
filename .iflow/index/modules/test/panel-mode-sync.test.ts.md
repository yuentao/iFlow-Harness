## Responsibility
测试 ChatPanel 的模式同步与移除计划退出处理。
## Coupled files
ChatPanel、PanelServices、vscode-stub、vitest。
## Contract
检查 setMode、cancel 调用与 handleRemovedPlanExit 状态更新。
## Invariants
模式变更按预期顺序调用；计划退出更新会话状态。