# esbuild.mjs

## Responsibility
构建脚本：用 esbuild 将扩展宿主打为 CJS 单文件，并复制通知二进制到 vendor 目录。

## Coupled files
`src/extension.ts`, `package.json`, `.vscodeignore`, `src/acp/os-notify.ts`

## Contract
入口 `src/extension.ts`，输出 `dist/extension.cjs`，format `cjs`、platform `node`、target `node20`、`minify` 与 `keepNames` 开启。`.md` 以 text loader 内联。

## Invariants
`external: ["vscode"]`。复制 `node_modules/node-notifier/vendor` 至 `vendor/os-notify/`，缺失则抛错提示先 `npm ci`。
