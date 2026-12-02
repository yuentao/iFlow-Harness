## Responsibility
模型把 `super-agent` / `super-agent-actions` 写成结构化工具调用时的宿主兜底回归：命中即走与正文围栏相同的派发链路。

## Coupled files
`src/panel/panel.js`、`src/acp/protocol.js`（RequestPermissionRequest、RequestPermissionResponse）、`shared/messages.js`（SessionState）、`test/vscode-stub.js`。

## Contract
经 PanelInternals 调用 `autoApproveSuperAgentTool` 与 sendPrompt，FakeManager 记录 spawn 调用。flush/waitFor 等待异步落定。

## Invariants
同一载荷的 pending/in_progress/completed 重复帧不重复派发。载荷取不出时只留日志与一次 toast，不伪造派发。