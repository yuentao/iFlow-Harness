## Responsibility
Prompt 队列的不可变 reducer：入队、删除、移动、查看头、出队与清空。

## Coupled files
`shared/queue.ts`
`shared/messages.ts`

## Contract
导出 `QUEUE_MAX`（10）、`enqueuePrompt`、`removeQueued`、`moveQueued`、`peekQueued`、`shiftQueued`、`clearQueue`，操作 `QueuedPromptUi[]`。

## Invariants
队列真值在 Extension Host，本模块只操作 UI 投影；完整负载存宿主侧以 id 索引的 map，base64 图片不进快照。