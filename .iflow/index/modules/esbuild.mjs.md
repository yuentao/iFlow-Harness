## Responsibility
用 esbuild 打包扩展宿主为 dist/extension.cjs，并复制 node-notifier 通知二进制到 vendor/os-notify。

## Coupled files
package.json、src/extension.ts、.vscodeignore、src/acp/os-notify.ts。

## Contract
入口 src/extension.ts；format cjs；platform node；target node20；external vscode；保留函数名并生成 sourcemap。

## Invariants
缺少 node_modules/node-notifier/vendor 时构建抛错；输出 dist/extension.cjs 被压缩。