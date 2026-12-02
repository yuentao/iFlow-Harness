## Responsibility
钉住 panel.ts 中 Super Agent 新消息到宿主方法的路由转发。

## Coupled files
`src/panel/panel.js`, `shared/messages.js`, `src/panel/super-agent.js`

## Contract
用 Object.create(ChatPanel.prototype) 造最小 harness，替换 postToWebview 与 _superHost 后调用 handleWebviewMessage。

## Invariants
每条消息必须命中 switch 分支转发，不得落入版本不匹配 tripwire 被静默丢弃。