## Responsibility
解析 `/qq <子命令>` 远程任务命令，只产出意图不执行。
## Coupled files
`shared/qq-task.ts` 共用 `/qq` 命令命名。
## Contract
导出 `parseQqCommand`、`buildQqHelpText`、`formatAck`、`normalizeCommandText`；失败返回 `{ ok:false, code, message }`。
## Invariants
不 import vscode、不读文件、不访问网络；解析错误不抛异常。