# shared/qq-command.ts

## Responsibility
QQ 远程任务命令纯解析器：将 /qq 聊天文本解析为 QqCommandIntent，并生成帮助与确认文本。

## Coupled files
shared/qq-task.ts（共用 /qq status 与 /qq log 命令命名空间）。

## Contract
导出 normalizeCommandText、parseQqCommand、buildQqHelpText、formatAck 及 QqCommandIntent、QqCommandParseResult。

## Invariants
仅解析不执行，不依赖 vscode、文件或网络；parseQqCommand 失败返回错误码对象而不抛异常。