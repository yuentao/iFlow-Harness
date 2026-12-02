## Responsibility
`/qq <子命令>` 远程任务命令的纯解析：产出 `QqCommandIntent`，并提供帮助文本与回执文案。

## Coupled files
`shared/qq-command.ts`
`shared/qq-task.ts`

## Contract
导出 `parseQqCommand`、`normalizeCommandText`、`buildQqHelpText`、`formatAck` 与类型 `QqCommandIntent`、`QqCommandErrorCode`、`QqCommandParseResult`。

## Invariants
只解析不执行：不 import vscode、不读文件、不访问网络。失败以 `{ ok: false, code, message }` 返回，不抛错。