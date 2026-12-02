# shared/super-timeline.ts

## Responsibility
从 SuperSessionUi 派生超流体时间线节点、进度、几何与边缘提示的纯计算逻辑。

## Coupled files
依赖 SuperSessionUi、SuperTodoUi 等会话视图结构；具体 import 未在摘录中给出。

## Contract
导出时间线派生、事实描述、进度汇总、几何估算、边缘提示与聚焦布局函数及节点尺寸常量。

## Invariants
阶段节点由 createdAt / startedAt / pending 超时 / endedAt / integration 时间派生。终态或 restored 会话的 todo 节点冻结。
