## Responsibility
构建扩展宿主 CJS 包，并复制 node-notifier 通知二进制到 vendor/os-notify。
## Coupled files
src/extension.ts、src/acp/os-notify.ts、package.json、.vscodeignore。
## Contract
入口 src/extension.ts 输出 dist/extension.cjs；external vscode；target node20；loader .md text。
## Invariants
缺少 node-notifier vendor 时构建失败；保留函数名；开启 sourcemap。