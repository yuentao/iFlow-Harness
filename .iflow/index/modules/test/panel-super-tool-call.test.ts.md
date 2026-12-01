## Responsibility
回归测试结构化工具调用式派发/管理的宿主兜底。
## Coupled files
src/panel/panel.js、src/acp/protocol.js、shared/messages.js、test/vscode-stub.js。
## Contract
覆盖 super-agent/super-agent-actions 工具名命中后走正文围栏派发/动作链路，重复帧不重复派发。
## Invariants
载荷取不出时只留日志与一次 toast，绝不伪造派发；使用 autoApproveSuperAgentTool。