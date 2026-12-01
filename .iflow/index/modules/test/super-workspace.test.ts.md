## Responsibility
测试 `SuperAgentManager` 工作区解析、预热与默认工作区回退。

## Coupled files

## Contract
覆盖有效根、缺失目录、文件路径、`EACCES`、预热命中/回退/并发。

## Invariants
无效默认工作区不致命；文件路径被拒绝；预热与派发共用解析结果。