## Responsibility
覆盖 SuperAgentManager 默认工作区解析与预热：工作区根、builtin 回退、无效设置警告、并发 prefetch。

## Coupled files
panel super-agent 模块、node:fs、node:path、vitest；使用临时目录。

## Contract
验证 dispatchSuperTasks 在存在/缺失/文件/权限失败等根下的行为与 toast。

## Invariants
无效默认工作区设置产生 warning；prefetch 与 dispatch 并发不重复解析；真失败不静默。