## Responsibility
用 esbuild 打包扩展宿主为 CJS bundle。
## Coupled files
src/extension.ts, dist/extension.cjs, prompts/*.md, vendor/os-notify, package.json
## Contract
format cjs、platform node、target node20、minify 与 keepNames，sourcemap 开启。
## Invariants
.md 以 text loader 内联；通知二进制复制到 vendor/os-notify。