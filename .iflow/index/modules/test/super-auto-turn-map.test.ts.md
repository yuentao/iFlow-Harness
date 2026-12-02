## Responsibility
回归 Super Agent 宿主自动回合队列：5 种 kind 的判空、仲裁选择与轮转游标。

## Coupled files

## Contract
通过 SUPER_AUTO_TURN_PRIORITY 与 SUPER_AUTO_TURN_HANDLERS 映射，对 pending 队列打桩并断言被调用的 drain。

## Invariants
reports、actionReceipts、delegated、corrections 四种队列按 mainSessionId 判空；merges 只判非空。