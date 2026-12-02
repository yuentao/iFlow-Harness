## Responsibility
管理多根工作区的会话目标根子集、iflow.sessionRoots 持久化与 add_dirs 计算。

## Coupled files
src/panel/workspace-roots.ts；esbuild.mjs；注释提及 src/extension.ts。

## Contract
导出 WorkspaceRootsService 类与 WorkspaceRootsServiceDeps 等结构化接口。

## Invariants
不直接依赖 ChatPanel；不重排 roots[0]，新会话根偏好不影响当前会话 CLI 上下文与 cwd。