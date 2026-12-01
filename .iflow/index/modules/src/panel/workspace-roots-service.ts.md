## Responsibility
管理多根工作区的会话根子集、持久化选择、UI 三态与 add_dirs 计算。

## Coupled files
src/panel/workspace-roots.ts

## Contract
导出 WorkspaceRootsServiceDeps、WorkspaceRootsService 与工作区/状态结构接口。

## Invariants
不导入 panel.ts；roots[0] 固定为 VSCode 首文件夹；add_dirs 的 cwd 按 hook、roots[0]、workspaceFolders[0] 顺序解析。