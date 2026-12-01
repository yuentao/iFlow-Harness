## Responsibility
prompt 队列纯 reducer：入队、删除、移动、查看/弹出队首与清空。
## Coupled files
依赖 `QueuedPromptUi` 类型；摘录未列出其他文件级耦合。
## Contract
导出 `QUEUE_MAX`、`enqueuePrompt`、`removeQueued`、`moveQueued`、`peekQueued`、`shiftQueued`、`clearQueue`。
## Invariants
`QUEUE_MAX` 为 10；满队入队返回 `ok:false`；未知 id 的删除/移动为 no-op；`shiftQueued` 消费 FIFO 队首。