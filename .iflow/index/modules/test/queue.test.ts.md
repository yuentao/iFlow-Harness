## Responsibility
M2 P0-3 queue reducers 纯逻辑测试：入队、移除、移动、查看、出队、清空。
## Coupled files
`shared/queue.ts`, `shared/messages.ts`
## Contract
覆盖 enqueuePrompt、removeQueued、moveQueued、peekQueued、shiftQueued、clearQueue、QUEUE_MAX。
## Invariants
reducers 不可变；输入数组不变；移动在两端 clamp。