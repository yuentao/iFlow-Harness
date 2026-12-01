## Responsibility
配置 Knip 的入口、项目文件与忽略依赖，用于检测未使用导出和依赖。

## Coupled files
package.json、webview/vite.config.ts。

## Contract
入口为 webview/src/main.tsx 与 scripts 下 mjs；项目覆盖 src、shared、prompts、webview/src。

## Invariants
忽略依赖 node-notifier；ignoreExportsUsedInFile 为 true；vite 配置指向 webview/vite.config.ts。