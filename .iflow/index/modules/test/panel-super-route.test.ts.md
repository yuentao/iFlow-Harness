## Responsibility
回归测试 panel 对 Super Agent 新消息的路由守卫与宿主方法转发。
## Coupled files
src/panel/panel.js、src/panel/super-agent.js、shared/messages.js。
## Contract
覆盖 superResidueList/superResidueHandle 等消息进入 WebviewToHost switch 并转发正确参数。
## Invariants
使用 ChatPanel 原型与假 _superHost；消息不得落入版本不匹配 tripwire 被静默丢弃。