## Responsibility
记录各版本发布变更，作为扩展版本号与发布摘要的唯一来源。

## Coupled files
CI 从本文件读取版本并写入 package.json；文档更新记录同步关联 README.md。

## Contract
按 `## [x.y.z]` 标题分节记录发布版本号与变更条目，供 CI 生成发布摘要。

## Invariants
CHANGELOG.md 为版本号唯一来源；`## [x.y.z]` 标题直接决定 package.json 版本。