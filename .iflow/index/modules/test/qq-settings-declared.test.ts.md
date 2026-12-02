## Responsibility
把 QQ 远程任务 9 项设置声明钉在磁盘：键名、类型、默认值、范围与 nls 文案。

## Coupled files
读取 `package.json`、`package.nls.json`、`package.nls.zh-cn.json`；依赖 `../shared/qq-access.js`。

## Contract
断言 `contributes.configuration.properties` 与中英文描述键存在且非空。

## Invariants
不含 adapter/endpoint/bridgePort；描述不得声称“只声明、未接线”。