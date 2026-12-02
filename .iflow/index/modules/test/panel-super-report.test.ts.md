## Responsibility
SuperReport 投递可靠性回归：SuperReportBuffer 以 `sessionId:attempt` 键控，drainSettled 非破坏性加 confirm 确认。

## Coupled files
`shared/super-agent.js`（SuperReportBuffer、superReportKey）、`src/panel/panel.js`（ChatPanel、PanelServices）、`test/vscode-stub.js`。

## Contract
经 PanelInternals 触达 ChatPanel 私有成员。makeContext 构造带 storageUri 的最小扩展上下文，calls 记录 sendPrompt 投递。

## Invariants
过期 attempt 的迟到汇报在取件时被忽略。投递确认前条目留在缓冲，心跳重投不重复排队、不重复累积正文。