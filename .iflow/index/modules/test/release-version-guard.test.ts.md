## Responsibility
校验 package.json.version 与 CHANGELOG.md 顶部版本一致，防止发布 manifest 版本滞后。

## Coupled files
- CHANGELOG.md
- package.json

## Contract
使用 vitest 的 describe/expect/it；断言 package.json.version 等于 CHANGELOG.md 顶部版本标题中的 x.y.z。

## Invariants
CHANGELOG.md 顶部必须存在版本标题；缺失时抛出错误。