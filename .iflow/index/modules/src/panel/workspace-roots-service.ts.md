## Responsibility
面板侧多根工作区管理：根列表投影、会话级根子集持久化与 `settings.add_dirs` 计算。

## Coupled files
`src/panel/workspace-roots.ts`, `src/panel/panel.ts`, `shared/messages.ts`

## Contract
导出 `WorkspaceRootsService`、`WorkspaceRootsServiceDeps`、`WorkspaceRootsWorkspace`、`WorkspaceRootsState`；依赖 `buildAddDirs`/`buildWorkspaceRootsUi`/`normalizeSelection`。

## Invariants
禁止 import `panel.ts`；`roots[0]` 恒为 VSCode 首个目录不被重排；`add_dirs` 沿用 ensureClient 的同一 cwd。