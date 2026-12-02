## Responsibility
锁住恢复历史会话期间点「新会话」的两条路径：写 store 前打断即放弃恢复，写 store 后排队并在 settle 后自动新建。

## Coupled files
`src/panel/panel.ts`、`shared/messages.js`、`shared/panel-constants.js`、`test/vscode-stub.js`

## Contract
以 `RESTORE_SETTLE_TIMEOUT_MS` 驱动 settle 断言；监视 recordSession、restoreSuperSessions、replaceTranscript。

## Invariants
打断成功时不发「已恢复会话」提示；排队路径只发一次 `session/new`；正常恢复不回归。