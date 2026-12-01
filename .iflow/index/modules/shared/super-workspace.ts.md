# shared/super-workspace.ts

## Responsibility
解析超流体子会话可用工作目录，按工作区、配置与内置目录顺序决策。

## Coupled files
无模块导入；不引 Node 内建，由宿主注入异步 SuperWorkspaceEnsure。

## Contract
导出 isAbsoluteWorkspacePath、planSuperWorkspaceRoot 与 resolveSuperWorkspaceRoot。

## Invariants
非绝对路径或普通文件时非阻断回退内置目录；探测与创建必须异步执行。