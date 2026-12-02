## Responsibility
校验 `package.json.version` 与 `CHANGELOG.md` 顶部版本一致，防止旧 manifest 被误装。

## Coupled files
`CHANGELOG.md`、`package.json`、`scripts/read-changelog.mjs`。

## Contract
读取 `CHANGELOG.md` 顶部 `## [x.y.z]` 标题，缺失时抛错；读取 `package.json` 的 version。

## Invariants
测试断言 `package.json.version` 等于 `CHANGELOG.md` 顶部版本。