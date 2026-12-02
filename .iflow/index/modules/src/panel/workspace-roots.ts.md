## Responsibility
多根工作区纯函数：根收集、别名、选择归一、`add_dirs` 构建与根前缀改写。

## Coupled files
`src/panel/workspace-roots-service.ts`, `shared/messages.ts`

## Contract
导出 `collectWorkspaceRoots`、`workspaceRootsFrom`、`normalizeSelection`、`buildAddDirs`、`rewriteRootMentions`、`buildWorkspaceRootsUi`、`aliasForRootPath`。

## Invariants
首个工作区目录固定 index 0 以保 CLI 进程 cwd；仅其余根排序；realpath 可注入以便测试。