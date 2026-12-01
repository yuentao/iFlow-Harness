## Responsibility
覆盖 `shared/memory-curate` 的事实解析、指纹归一、整理计划、应用与调度判断。

## Coupled files
`shared/memory-curate.js`。

## Contract
`parseManagedFacts` 仅取托管区条目；`planCuration` 生成 dedupe 等动作；`applyCurationPlan` 保留未选条目。

## Invariants
围栏代码块与 `@path` 导入不得误判；指纹忽略大小写、空白与标点；预算控制影响计划。