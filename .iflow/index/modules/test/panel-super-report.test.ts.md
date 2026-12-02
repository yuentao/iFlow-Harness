## Responsibility
覆盖 SuperReportBuffer 按 `sessionId:attempt` 键控与汇报投递确认（drainSettled + confirm）。

## Coupled files
`src/panel/panel.js`, `shared/super-agent.js`, `test/vscode-stub.js`

## Contract
以 ChatPanel 实例与 PanelInternals 断言投递、去重与迟到 attempt 忽略。

## Invariants
过期 attempt 的迟到汇报不得污染当前轮；主会话忙时条目留在缓冲、下一拍重投且不重复排队。