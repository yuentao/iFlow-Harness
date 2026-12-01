## Responsibility
覆盖 QqService 入站准入：白名单、群聊 @、enabled 开关、私聊任务派发与待审核用户。

## Coupled files

## Contract
断言未授权私聊不派发不回执，交 onPendingUser；enabled=false 静默忽略；群聊未列 allowedGroups 或未 @ 静默拒绝。

## Invariants
白名单外用户只进待审核队列；LONG_OPENID 等夹具常量保持。