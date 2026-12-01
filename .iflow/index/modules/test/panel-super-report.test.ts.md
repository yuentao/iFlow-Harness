## Responsibility
回归 Super Agent 汇报投递与 `SuperReportBuffer` 的 attempt 键控行为。

## Coupled files
`src/panel/panel.js`、`shared/super-agent.js`、`test/vscode-stub.js`。

## Contract
构造 `ChatPanel` 与缓冲，验证同 id 不同 attempt 保留、过期迟到汇报忽略、`drainSettled` 非破坏性及确认前重投。

## Invariants
汇报键为 `sessionId:attempt`；未确认条目不丢；主会话忙或投递失败时下一拍心跳重投且不重复累积。