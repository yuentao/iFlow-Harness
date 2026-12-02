## Responsibility
验证 SuperAgentHost 自动回合队列 5 种 kind 的派发、判空与轮转仲裁。

## Coupled files
`src/panel/super-agent-host.js`。

## Contract
通过公开 drain 方法及 pending* 队列打桩，断言仅调用被选中的 drain 并推进轮转游标。

## Invariants
4 种队列按 mainSessionId 判空；merges 只判非空；kind 顺序由 SUPER_AUTO_TURN_PRIORITY 固定。