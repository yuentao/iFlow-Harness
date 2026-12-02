# test/qq-command.test.ts

## Responsibility
测试 `shared/qq-command` 的命令解析、帮助文本与回执格式化。

## Coupled files
`shared/qq-command.ts`

## Contract
导入 `parseQqCommand`、`normalizeCommandText`、`buildQqHelpText`、`formatAck`，通过 `parseOk`/`parseErr` 辅助断言意图或错误码。

## Invariants
每个意图至少一例。帮助文本覆盖全部子命令。`task` 提示词只去首尾空白。
