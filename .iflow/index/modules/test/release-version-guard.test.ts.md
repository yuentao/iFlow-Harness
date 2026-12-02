## Responsibility
守卫发布一致性：断言 `package.json.version` 等于 `CHANGELOG.md` 顶部 `## [x.y.z]` 版本。

## Coupled files
- `CHANGELOG.md`
- `package.json`
- `scripts/read-changelog.mjs`

## Contract
导出无；`describe("发布版本一致性")` 含一例。`readChangelogTopVersion()` 用正则读顶部版本，缺失时抛错。

## Invariants
- 版本头格式必须与 `scripts/read-changelog.mjs` 解析的一致。
