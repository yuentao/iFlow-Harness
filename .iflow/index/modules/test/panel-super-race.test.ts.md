## Responsibility
Super Agent 队列竞态回归测试（bug 修复批 SA-A）：动作回执 drain 出队、dispose 清理、心跳 tick 抛错、参数纠错锁、合并 drain 失败唤醒。

## Coupled files
`src/panel/panel.js`、`shared/super-agent.js`、`shared/messages.js`、`test/vscode-stub.js`

## Contract
直接调用 `drainSuperActionReceipts` 与 `drainSuperToolCallCorrections` 等内部方法，经 `PanelInternals` 断言车道标志与队列归属。

## Invariants