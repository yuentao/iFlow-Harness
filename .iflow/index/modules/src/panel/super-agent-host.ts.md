## Responsibility
Super Agent 宿主回调、派发结果、残留确认与归档恢复协调。

## Coupled files
无直接文件耦合记录。

## Contract
导出 `SuperAgentHost`、`SuperAgentHostCallbacks`、`dispatchOutcome`。

## Invariants
派发结果映射为 `dispatched` 或 `failed`；残留操作需用户确认；归档指纹用于紧急刷新。