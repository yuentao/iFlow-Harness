## Responsibility
构建扩展宿主 CJS 包，并复制通知二进制到 vendor/os-notify。
## Coupled files
src/extension.ts, src/acp/os-notify.ts, package.json
## Contract
入口 src/extension.ts；输出 dist/extension.cjs；external vscode；target node20；minify 且 keepNames。
## Invariants
缺少 node-notifier vendor 目录时构建失败；.md 以 text loader 打包；源映射开启。