## Responsibility
记录版本变更与发布摘要，是版本号唯一来源。
## Coupled files
package.json 由 CI 读取版本号；README.md 记录功能说明。
## Contract
`## [x.y.z]` 标题定义版本；条目为对应版本发布摘要。
## Invariants
版本号写入 `package.json`；不在此文件外另设版本来源。