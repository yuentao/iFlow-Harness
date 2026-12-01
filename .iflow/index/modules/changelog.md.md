## Responsibility
记录各版本发布摘要，并作为版本号的唯一来源。

## Coupled files
.github/workflows/release.yml, package.json

## Contract
版本号从 `## [x.y.z]` 标题读取；其下条目作为该版本发布摘要。

## Invariants
发布工作流依赖顶部章节；最新条目为 3.14.0（2026-11-29）。