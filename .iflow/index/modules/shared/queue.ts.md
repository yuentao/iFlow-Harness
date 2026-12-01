## Responsibility
Prompt 队列的纯 reducer：入队、删除、移动、查看队首、出队与清空。
## Coupled files
类型来自 `QueuedPromptUi`；无其他已确认仓库路径。
## Contract
导出 `QUEUE_MAX`、`enqueuePrompt`、`removeQueued`、`moveQueued`、`peekQueued`、`shiftQueued`、`clearQueue`。
## Invariants
队列上限 10；helper 返回新数组；完整图片/文件负载留在宿主侧平行映射，不随快照传输。