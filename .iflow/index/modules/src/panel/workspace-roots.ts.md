## Responsibility
提供多根工作区路径收集、别名、归一化与重写的纯函数。

## Coupled files
被 src/panel/workspace-roots-service.ts 使用；依赖 shared/messages（摘录导入）。

## Contract
导出 aliasForRootPath、collectWorkspaceRoots、workspaceRootsFrom、normalizeSelection、buildAddDirs、rewriteRootMentions、buildWorkspaceRootsUi。

## Invariants
首个 workspace folder 保持索引 0；其余根排序；Windows 路径键小写；realpath 可注入。