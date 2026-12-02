## Responsibility
宿主侧测试：子会话管理动作失败可观测，动作结果以 hidden prompt 回执主会话。

## Coupled files
导入 ../src/panel/panel.js、../src/panel/super-agent.js、../shared/super-agent.js、./vscode-stub.js。

## Contract
覆盖 cancel 动作、动作回执、静默失败告警、hidden prompt 投递。

## Invariants
断言动作失败留日志/ toast，成功动作只回执主会话一次。