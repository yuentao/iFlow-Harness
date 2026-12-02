# test/qq-settings-declared.test.ts

## Responsibility
对 package.json 中 QQ 远程任务 9 项设置声明的磁盘级断言：键名、类型、默认值、取值范围、nls 文案。

## Coupled files
`package.json`, `package.nls.json`, `package.nls.zh-cn.json`, `shared/qq-access.js`

## Contract
读取并解析三份 JSON。校验每个 iflow.qq.* 键的 schema 与 nls 键存在且非空。

## Invariants
不得出现「仅声明」「尚未接线」类描述。历史遗留 adapter/endpoint/bridgePort 设置已移除。
