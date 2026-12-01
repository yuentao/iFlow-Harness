## Responsibility
扩展的简体中文本地化表，为 package.json 中的 %key% 占位符提供中文取值。

## Coupled files
package.json
package.nls.json

## Contract
键名与 package.nls.json 相同，取值译为中文，例如 iflow.displayName 为「心流·驭光」。

## Invariants
保持纯 JSON 对象；键集合与 package.nls.json 对齐。