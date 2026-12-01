## Responsibility
回归面板级结构化工具调用式 Super Agent 派发与管理兜底。

## Coupled files
`src/panel/panel.js`、`src/acp/protocol.js`、`shared/messages.js`、`test/vscode-stub.js`。

## Contract
验证 `super-agent`/`super-agent-actions` 工具名命中时走与正文围栏相同的派发/动作链路，并处理权限请求。

## Invariants
同载荷重复帧不重复派发；载荷不可取时只留痕与一次 toast；绝不伪造派发。