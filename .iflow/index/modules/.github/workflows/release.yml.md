## Responsibility
在 release 分支打包并发布扩展，版本号取自 CHANGELOG.md 顶部章节。

## Coupled files
CHANGELOG.md, package.json, .github/workflows/ci.yml

## Contract
触发为 push 到 release 与 workflow_dispatch；权限 `contents: write` 与 `id-token: write`；`vsce publish --oidc`。

## Invariants
并发按 ref 分组且 `cancel-in-progress: false`；手动触发仅限 release 分支。