## Responsibility
配置 knip 的入口、项目文件范围、忽略导出与依赖检查。
## Coupled files
webview/src/main.tsx, webview/vite.config.ts
## Contract
workspaces 根目录；entry 与 project 为 glob；ignoreExportsUsedInFile 为 true。
## Invariants
使用 knip@6 schema；ignoreDependencies 含 node-notifier；vite 配置指向 webview/vite.config.ts。