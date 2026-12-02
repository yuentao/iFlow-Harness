## Responsibility
验证 `host-message-bus` 订阅者异常隔离：抛错订阅者不阻塞后续订阅者、记录 console.error、退订后不再调用。

## Coupled files
`webview/src/host-message-bus`、`shared/messages`（`HostToWebview`）。

## Contract
jsdom 环境；每个用例 `vi.resetModules()` 后动态 import 总线模块；`disposers` 在 `afterEach` 统一释放。

## Invariants
不得残留 window 监听器。订阅顺序与消息投递顺序一致。失败消息类型与错误经 `console.error` 输出。