## Responsibility
子会话归档宿主接线回归：状态变更落盘、重启后恢复看板、历史记录如实标注、归档随会话删除。

## Coupled files
`src/panel/super-store.js`, `src/panel/panel.js`, `shared/super-agent.js`, `shared/messages.js`, `test/vscode-stub.js`

## Contract
用 readSuperSessionArchive / writeSuperSessionArchive 与 superTranscriptFileName 校验落盘与转录快照。

## Invariants
恢复出的记录标为历史而非运行中；会话删除后其子会话记录不得残留。