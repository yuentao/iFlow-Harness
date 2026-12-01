## Responsibility
覆盖 Super Agent 宿主自动回合队列的派发与判空。
## Coupled files
依赖 SuperAgentHost、SuperAgentHostCallbacks；具体路径未在摘录中确认。
## Contract
验证 SUPER_AUTO_TURN_PRIORITY、SUPER_AUTO_TURN_HANDLERS 对应 5 种 kind 的 drain 行为。
## Invariants
4 种队列按 mainSessionId 判空；merges 只判非空；仲裁只调用选中 drain 并轮转游标。