## Responsibility
定义 release 分支的打包与发布工作流。

## Coupled files
package.json, CHANGELOG.md, .github/workflows/ci.yml

## Contract
在 ubuntu-latest 运行 l10n:check、typecheck、lint:deps、test 并读取 CHANGELOG.md。

## Invariants
concurrency 禁用 cancel-in-progress；具备 contents: write 与 id-token: write 权限。