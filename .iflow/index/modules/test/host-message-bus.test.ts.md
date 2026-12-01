## Responsibility
验证 webview host message bus 的订阅失败隔离与退订行为。

## Coupled files
webview/src/host-message-bus、shared/messages。

## Contract
每个用例重置模块；订阅 toast 消息；失败订阅记录 console.error。

## Invariants
一个订阅抛错不阻断下一个；同消息按注册顺序投递；退订后不再调用。