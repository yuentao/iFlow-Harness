## Responsibility
纯函数提示队列 reducer，操作 `QueuedPromptUi[]` 投影。
## Coupled files
无已确认的仓库路径；完整载荷由宿主侧并行 map 保存。
## Contract
导出 `QUEUE_MAX`、`enqueuePrompt`、`removeQueued`、`moveQueued`、`peekQueued`、`shiftQueued`、`clearQueue`。
## Invariants
所有 helper 返回新数组；未知 id 为 no-op；入队超过 `QUEUE_MAX` 失败。