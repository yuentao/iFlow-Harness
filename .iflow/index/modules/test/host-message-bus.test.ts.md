## Responsibility
验证 webview host message bus 的订阅者隔离、错误日志与退订行为。
## Coupled files
依赖 `HostToWebview` 消息类型与 `host-message-bus` 模块；每个用例通过 `vi.resetModules` 获取新实例。
## Contract
断言抛错订阅者不阻断后续订阅者；同一消息按顺序投递；`console.error` 记录失败类型与错误；退订后不再调用。
## Invariants
模块级订阅表与单一 window listener 在用例间隔离；`afterEach` 执行 disposer 并恢复 mock；`jsdom` 环境运行。