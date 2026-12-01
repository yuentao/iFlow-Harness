## Responsibility
验证 Super Agent 宿主自动回合队列的派发与判空。

## Coupled files
耦合路径未在输入中完整确认。

## Contract
覆盖 SUPER_AUTO_TURN_PRIORITY 五种 kind 与对应 drain 方法。

## Invariants
4 种队列按 mainSessionId 判空；merges 只判非空；仲裁只调用选中 drain 并移动游标。