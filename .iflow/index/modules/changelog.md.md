## Responsibility
项目的版本唯一来源，CI 从 `## [x.y.z]` 标题读取版本号。

## Coupled files
`package.json`, `README.md`.

## Contract
标题中的版本号写入 `package.json`；其下条目作为该版本的发布摘要。

## Invariants
最新条目为 `3.14.1`（2026-12-02）；版本标题必须使用 `## [x.y.z]` 形式。