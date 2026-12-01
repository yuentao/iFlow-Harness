## Responsibility
静态断言 QQ 远程任务 9 项设置声明：键名、类型、默认值、取值范围与 nls 文案。

## Coupled files
package.json
package.nls.json
package.nls.zh-cn.json
shared/qq-access.ts

## Contract
遍历 contributes.configuration.properties 中的 iflow.qq.* 键。校验 schema 类型与枚举，并校验 en、zh 两份 bundle 的 nls 键非空。

## Invariants
描述不得再声称「只声明、未接线」。未实现能力须写明会被拒绝。adapter / endpoint / bridgePort 已移除。