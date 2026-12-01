## Responsibility
在 release 分支打包并发布扩展。
## Coupled files
CHANGELOG.md, package.json
## Contract
从 CHANGELOG.md 顶部读取版本写入 package.json，使用 vsce publish --oidc 与 gh release。
## Invariants
push 到 release 即发布；手动 dispatch 仅限 release；并发不取消进行中发布。