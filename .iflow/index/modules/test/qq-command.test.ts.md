## Responsibility
测试 /qq 命令解析、错误码、帮助文本与 ack 格式化。

## Coupled files
shared/qq-command.js。

## Contract
parseQqCommand 解析各意图；parseErr 返回错误码；buildQqHelpText 覆盖全部子命令。

## Invariants
task 提示词保留内部空白；ALL_SUBCOMMANDS 列表固定；formatAck 按意图输出。