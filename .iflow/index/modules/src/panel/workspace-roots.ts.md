## Responsibility
提供多根工作区的纯函数：根收集、别名、选择归一、add_dirs、根前缀改写与 UI 构建。

## Coupled files
src/panel/workspace-roots-service.ts

## Contract
导出 aliasForRootPath、collectWorkspaceRoots、workspaceRootsFrom、normalizeSelection、buildAddDirs、rewriteRootMentions、buildWorkspaceRootsUi。

## Invariants
首个工作区文件夹保持索引 0，其余根排序；realpath 可注入；路径比较在 Windows 忽略大小写。