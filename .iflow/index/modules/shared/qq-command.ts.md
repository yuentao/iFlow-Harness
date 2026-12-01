## Responsibility
解析 `/qq` 远程任务命令为意图，生成帮助文本与确认文案；纯逻辑无 VSCode/IO。
## Coupled files
`shared/qq-task.ts`：摘要末尾提示 `/qq status`、`/qq log`，与本模块命令命名共用。
## Contract
导出 `normalizeCommandText`、`parseQqCommand`、`buildQqHelpText`、`formatAck`；失败结果含 `code` 与 `message`。
## Invariants
不抛错；命名空间固定 `/qq`；`log` 是 `status` 别名；只解析不执行。