## Responsibility
解析超流体派发可用工作目录，含设置值、内置默认目录与非阻断回退。

## Coupled files
无直接文件依赖；存在性、目录判定与创建通过注入的 SuperWorkspaceEnsure 完成。

## Contract
导出 isAbsoluteWorkspacePath、planSuperWorkspaceRoot、resolveSuperWorkspaceRoot 及 SuperWorkspacePlan 等类型。

## Invariants
无打开文件夹时用 iflow.superAgent.defaultWorkspace 或内置默认目录；非绝对路径/非目录非阻断回退；宿主绝不同步探测。