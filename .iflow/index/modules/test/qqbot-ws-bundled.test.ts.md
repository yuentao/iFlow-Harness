## Responsibility
回归守卫：QQBot 的 ws 必须随 host bundle 静态打进 dist/extension.cjs。

## Coupled files
esbuild.mjs、src/qq/qqbot/ws-transport.ts

## Contract
用仓库自带 esbuild 现场 bundle ws-transport.ts，选项复刻 esbuild.mjs host 入口：bundle、cjs、node、只把 vscode 标 external。

## Invariants
产物须含 ws 模块实现且无运行期 createRequire 动态加载；构建失败即失败，无 skip 分支；不连网关、不碰凭据。