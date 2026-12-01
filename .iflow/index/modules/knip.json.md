## Responsibility
配置 knip 的入口、项目文件与依赖检查范围。
## Coupled files
webview/src/main.tsx, scripts/**/*.mjs, webview/vite.config.ts
## Contract
ignoreExportsUsedInFile 为 true，ignoreDependencies 包含 node-notifier。
## Invariants
vite 配置指向 webview/vite.config.ts。