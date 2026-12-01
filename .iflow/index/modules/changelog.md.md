## Responsibility
记录版本发布摘要，并作为版本号唯一来源。
## Coupled files
package.json
## Contract
CI 从 `## [x.y.z]` 标题读取版本写入 package.json。
## Invariants
每个版本条目位于对应标题下，作为该版本发布摘要。