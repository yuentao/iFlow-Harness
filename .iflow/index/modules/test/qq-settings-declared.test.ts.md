## Responsibility
固定 QQ 远程任务 9 项设置声明、类型、默认值、枚举和 nls 文案。
## Coupled files
shared/qq-access.js；package.json；package.nls.json；package.nls.zh-cn.json。
## Contract
读取 package.json 与两份 nls bundle，断言 iflow.qq.* 设置和描述键。
## Invariants
不得再声明“只声明、未接线”；未实现能力须写明会被拒绝；adapter/endpoint/bridgePort 已移除。