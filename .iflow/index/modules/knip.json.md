## Responsibility
配置 knip 的入口、项目文件范围与依赖豁免。

## Coupled files
webview/src/main.tsx, webview/vite.config.ts, package.json

## Contract
entry 含 webview/src/main.tsx 与 scripts/**/*.mjs；vite 配置指向 webview/vite.config.ts。

## Invariants
ignoreExportsUsedInFile 为 true；ignoreDependencies 为 ["node-notifier"]。