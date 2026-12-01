## Responsibility
用 esbuild 把 src/extension.ts 打成 CJS 扩展宿主包，并复制通知二进制。

## Coupled files
src/extension.ts, dist/extension.cjs, .vscodeignore, package.json, vendor/os-notify

## Contract
输出 dist/extension.cjs；format 为 cjs；target 为 node20；external 为 vscode；`.md` 走 text loader。

## Invariants
minify 与 keepNames 同时开启；生成 sourcemap；通知二进制复制到 vendor/os-notify。