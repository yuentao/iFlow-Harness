## Responsibility
解析 `/qq` 远程任务命令为意图；生成帮助文本与确认文案。
## Coupled files
`shared/qq-task.ts` 的任务摘要提示复用同一命令命名空间。
## Contract
导出 `parseQqCommand`、`normalizeCommandText`、`buildQqHelpText`、`formatAck` 及意图/错误类型。
## Invariants
只解析不执行；不依赖 vscode、文件或网络；失败以返回码表达而不抛错。