## Responsibility
回归守卫：验证 QQBot 的 `ws` 依赖被静态打包进 host bundle，而非运行期 `createRequire("ws")` 动态加载。

## Coupled files
以 `esbuild` 现场构建 `src/qq/qqbot/ws-transport.ts`，选项复刻 `esbuild.mjs` 的 host 入口（bundle + cjs + node + 仅 vscode 标 external）。

## Contract
`buildHostLike` 输出到临时目录 `extension.cjs`，读取产物断言含 ws 模块实现字符串且无运行期 `createRequire('ws')`。构建产物缺失或为空直接抛错失败，无 skip 分支。

## Invariants
产物必须非空才继续断言。测试不连网关、不碰凭据，临时目录在 `afterAll` 清理。
