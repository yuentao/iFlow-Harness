## Responsibility
管理多根工作区的会话根集合、持久化的下一会话选择，以及 UI 与 add_dirs 投影。

## Coupled files
依赖 src/panel/workspace-roots.ts 与 shared/messages（摘录导入）。

## Contract
导出 WorkspaceRootsService 与接口；读取 workspaceState、计算 selected/applied/pending、构建 add_dirs。

## Invariants
roots[0] 始终为 VSCode 首文件夹；add_dirs 的 cwd 优先 services.workspaceRoot，再 roots[0]；applied 的 undefined/null/array 三态保持。