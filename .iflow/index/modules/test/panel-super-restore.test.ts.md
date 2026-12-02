## Responsibility
子会话归档的宿主接线回归：状态变更即落盘、重启后恢复历史子会话并重建看板、恢复记录如实标为历史、归档随会话删除。

## Coupled files
`src/panel/super-store.js`（readSuperSessionArchive、writeSuperSessionArchive、writeSuperTranscriptSnapshot、superTranscriptFileName）、`shared/super-agent.js`、`shared/messages.js`、`src/panel/panel.js`。

## Contract
经 PanelInternals 与 `getSuperAgent()` 断言落盘文件与看板状态。切换会话用 switchTo，消息经 postToWebview 桩捕获。

## Invariants
恢复出的子会话不得标成运行中。遗留 transcript 快照在 cleanup 后被清掉。会话删除时其归档一并消失。