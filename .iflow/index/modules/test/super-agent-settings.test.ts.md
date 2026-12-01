## Responsibility
对账 Super Agent 重试策略设置的三层一致性。

## Coupled files
package.json, package.nls.json, package.nls.zh-cn.json, test/helpers/store-mock.ts。

## Contract
检查 iflow.superAgent.maxAttempts 与 iflow.superAgent.dependencyPolicy 的声明、本地化与设置页控件。

## Invariants
nls 键集合一致；设置页按「后台任务与并发」「安全与信任」分组渲染。