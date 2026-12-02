## Responsibility
宿主侧测试：Super Agent 动作、参数纠错、合并 drain 的竞态回归。

## Coupled files
导入 ../src/panel/panel.js、../shared/super-agent.js、../shared/messages.js、./vscode-stub.js。

## Contract
覆盖 drainSuperActionReceipts、drainSuperToolCallCorrections、dispose 清理、心跳、合并唤醒。

## Invariants
断言回执安全出队、dispose 复位、心跳 auto-stop、共用车道锁、合并失败重排队尾。