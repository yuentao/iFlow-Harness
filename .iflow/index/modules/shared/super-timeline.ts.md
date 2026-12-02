# shared/super-timeline.ts

## Responsibility
派生子会话时间线节点、待办详情文本、进度汇总与水平聚焦布局参数。

## Coupled files
摘要未包含 import 声明；引用 SuperSessionUi 与 SuperTodoUi 类型。

## Contract
导出 deriveSuperTimeline、summarizeSuperTimelineProgress 与布局计算函数。

## Invariants
终态或 restored 会话冻结待办节点；几何常量默认尺寸 22、间距 88。