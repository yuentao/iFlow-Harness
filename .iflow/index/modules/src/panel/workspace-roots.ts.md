## Responsibility
提供多根工作区路径收集、别名分配、选区归一化、add_dirs 构造与根前缀重写纯函数。

## Coupled files
src/panel/workspace-roots-service.ts（调用本模块辅助函数）；引用 shared/ 类型。

## Contract
导出 workspaceRootsFrom、normalizeSelection、buildAddDirs、rewriteRootMentions 等函数。

## Invariants
roots[0] 保持首位不变，其余根排序以稳定 cwd；realpath 可注入，Windows 下路径比较忽略大小写。