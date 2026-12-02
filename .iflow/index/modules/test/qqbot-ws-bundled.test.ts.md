## Responsibility
回归守卫：QQBot 的 `ws` 必须被 esbuild 静态打进 host bundle，避免运行期缺模块。
## Coupled files
`src/qq/qqbot/ws-transport.ts`, `esbuild.mjs`
## Contract
现场构建 host-like bundle，断言含 ws 实现且无运行期 createRequire("ws") 动态加载。
## Invariants
只把 vscode 标 external；临时目录用后删除；不连网关、不碰凭据。