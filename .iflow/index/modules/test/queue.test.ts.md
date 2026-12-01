## Responsibility
queue reducers 纯逻辑测试：入队上限、移除、移动、出队与清空。

## Coupled files
shared/queue.js、shared/messages.js

## Contract
断言 enqueue 遵守 QUEUE_MAX、未知 id 为内容等价 no-op、move 在两端 clamp、各 reducer 不修改输入。

## Invariants
输入数组保持原样；本文件仅覆盖纯 reducer，宿主接线另测。