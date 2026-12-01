## Responsibility
配置 Knip 的入口、项目文件、忽略依赖与 Vite 配置。
## Coupled files
webview/src/main.tsx、webview/vite.config.ts。
## Contract
入口 webview/src/main.tsx 与 scripts/**/*.mjs；项目覆盖 src/shared/prompts/webview；忽略 node-notifier。
## Invariants
ignoreExportsUsedInFile 为 true；vite.config 指向 webview/vite.config.ts。