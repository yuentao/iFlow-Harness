## Responsibility
Git worktree 生命周期：创建、提交、检查、移除，以及 super 隔离根解析。

## Coupled files
未从大纲确认导入文件；导出供 panel 层调用。

## Contract
导出 createWorktree、commitWorktree、inspectWorktreeState、resolveSuperWorktreeRoot 等函数与超时常量。

## Invariants
创建超时 120000ms；super 分支前缀 "iflow/super/"；依赖目录 "node_modules"。