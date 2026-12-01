## Responsibility
扩展的英文默认本地化表，为 package.json 中的 %key% 占位符提供取值。

## Coupled files
package.json
package.nls.zh-cn.json

## Contract
键名对应占位符，例如 iflow.displayName、command.openPanel.title、iflow.configuration.theme.description。

## Invariants
保持纯 JSON 对象；键集合与 package.nls.zh-cn.json 对齐。