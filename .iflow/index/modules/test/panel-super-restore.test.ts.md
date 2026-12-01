## Responsibility
回归子会话归档的落盘、重启恢复、历史看板重建与删除联动。

## Coupled files
`src/panel/panel.js`、`src/panel/super-store.js`、`shared/super-agent.js`、`shared/messages.js`、`test/vscode-stub.js`。

## Contract
覆盖 `writeSuperSessionArchive`/`readSuperSessionArchive`、转录快照、恢复主会话时取回子会话及清理归档。

## Invariants
子会话状态变化即落盘；恢复记录标为历史；主会话删除时其子会话归档与转录一并删除。