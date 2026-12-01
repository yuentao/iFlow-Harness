## Responsibility
配置 webview TypeScript 编译选项，覆盖 src、shared 与 prompts 类型声明。
## Coupled files
webview/src
shared
prompts/md.d.ts
## Contract
启用 ES2022、ESNext、Bundler、react-jsx、strict、noEmit 与 vite/client、node 类型。
## Invariants
include 覆盖 src、shared 与 prompts/md.d.ts；skipLibCheck 为 true。