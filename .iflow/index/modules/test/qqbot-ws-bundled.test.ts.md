## Responsibility
回归守卫：用仓库自带 esbuild 现场打包 ws-transport.ts，确认 ws 被静态内联进 host bundle。

## Coupled files
esbuild.mjs
src/qq/qqbot/ws-transport.ts

## Contract
构建选项复刻 esbuild.mjs host 入口：bundle、cjs、node20，仅 vscode 为 external；构建失败即用例失败。

## Invariants
产物不得含运行期 createRequire("ws") 动态加载；产物文件必须存在且非空。
