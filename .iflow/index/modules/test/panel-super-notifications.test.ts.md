## Responsibility
Super Agent 完成提示分档测试：每个子会话进入终态各提示一次（`childDone`/`child`）；主会话汇报回合用 `superReport`/`done`。

## Coupled files
`src/panel/panel.js`、`shared/super-agent.js`、`shared/notifications.js`、`shared/messages.js`、`test/vscode-stub.js`

## Contract
`spyCues` 监视 notify 与 sound；`runHiddenTurn` 覆盖 hidden 回合；断言事件序列与 `OsNotifyDecision` 判定结果。

## Invariants