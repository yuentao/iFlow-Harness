## Responsibility
钉住 panel.ts 对新 Super Agent 消息（superResidueList、superResidueHandle 等）的路由守卫与参数转发。

## Coupled files
`src/panel/panel.js`（ChatPanel、handleWebviewMessage）、`shared/messages.js`（HostToWebview、WebviewToHost）、`src/panel/super-agent.js`（SuperResidueItem）。

## Contract
以 `Object.create(ChatPanel.prototype)` 造最小面板；注入 `_superHost` 桩、postToWebview、log、store。makeHarness 返回 posted 供断言。

## Invariants
每条消息转发到对应宿主方法且传入原参数。消息不落入版本不匹配 tripwire 被静默丢弃。