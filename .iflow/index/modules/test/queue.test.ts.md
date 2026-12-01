## Responsibility
队列 reducer 纯逻辑单测：入队、删除、移动、查看、出队、清空。

## Coupled files
shared/queue.ts
shared/messages.ts

## Contract
断言 enqueuePrompt 遵守 QUEUE_MAX、溢出返回 ok=false；宿主接线由 panel-queue.test.ts 覆盖。

## Invariants
所有 reducer 不改动入参数组；未知 id 为内容等价的 no-op。
