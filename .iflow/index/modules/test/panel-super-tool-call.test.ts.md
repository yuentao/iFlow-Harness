## Responsibility
结构化工具调用式派发/管理的面板级兜底回归：名字命中走同一派发链路、重复帧不重复派发、载荷缺失只留痕。

## Coupled files
`src/panel/panel.js`, `src/acp/protocol.js`, `shared/messages.js`, `test/vscode-stub.js`

## Contract
断言 autoApproveSuperAgentTool 与 sendPrompt 调用次数及 toast 级别。

## Invariants
同一载荷的 pending → in_progress → completed 帧只派发一次；载荷取不出时不得伪造派发。