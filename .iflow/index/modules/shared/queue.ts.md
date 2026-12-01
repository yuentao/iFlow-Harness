# shared/queue.ts

## Responsibility
管理前端展示用提示词队列 QueuedPromptUi[] 的不可变纯函数归约器（入队、移除、移动、取头与清空）。

## Coupled files
无已验证的 repo-relative 耦合路径（仅类型导入 QueuedPromptUi）。

## Contract
导出 QUEUE_MAX、enqueuePrompt、removeQueued、moveQueued、peekQueued、shiftQueued、clearQueue。

## Invariants
所有操作保持不可变并返回新数组；默认队列上限 QUEUE_MAX 为 10，超出时 enqueuePrompt 返回 ok: false。