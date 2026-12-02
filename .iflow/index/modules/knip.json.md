## Responsibility
配置 Knip 死代码与未使用依赖检查的入口、作用域及忽略规则。

## Coupled files
声明入口 webview/src/main.tsx，关联 Vite 配置 webview/vite.config.ts。

## Contract
扫描 src、shared、prompts 与 webview 源码及 scripts 脚本。

## Invariants
启用 ignoreExportsUsedInFile，并忽略 node-notifier 依赖。