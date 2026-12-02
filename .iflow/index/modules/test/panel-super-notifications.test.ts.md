## Responsibility
宿主侧测试：Super Agent 完成提示分档与汇报回合通知。

## Coupled files
导入 ../src/panel/panel.js、../shared/super-agent.js、../shared/notifications.js、./vscode-stub.js。

## Contract
覆盖 childDone、superReport、动作回执静音、普通用户回合 turnDone 不变。

## Invariants
断言每个子会话终态各提示一次、汇报回合 done 音、动作回执完全静音。