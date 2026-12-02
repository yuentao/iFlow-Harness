## Responsibility
M2 P0-3 队列 reducers 的纯逻辑单测，固定入队、删除、移动、出队与清空的行为。

## Coupled files
被测函数来自 `shared/queue.js`：`QUEUE_MAX`、`enqueuePrompt`、`removeQueued`、`moveQueued`、`peekQueued`、`shiftQueued`、`clearQueue`。`shared/messages.js` 提供 `QueuedPromptUi` 类型。

## Contract
断言 enqueue 遵守 `QUEUE_MAX` 且溢出项不入队，所有 reducer 为不可变（输入数组不变），`moveQueued` 两端 clamp、未知 id 为内容相等的 no-op。

## Invariants
reducer 不修改入参数组。宿主编排接线（流式 sendPrompt 入队、settle 派发等）不在本文件，由 `test/panel-queue.test.ts` 覆盖。
