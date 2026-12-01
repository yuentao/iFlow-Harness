## Responsibility
从 SuperSessionUi 派生时间线节点、进度、几何与边缘提示布局。

## Coupled files
无直接文件依赖；消费 SuperSessionUi 与 SuperTodoUi 类型。

## Contract
导出 deriveSuperTimeline、describeSuperTimelineFacts、summarizeSuperTimelineProgress 及几何/边缘布局函数。

## Invariants
导出 SUPER_TODO_DETAIL_SEP、SUPER_TIMELINE_NODE_SIZE、SUPER_TIMELINE_NODE_PITCH、SUPER_TIMELINE_FADE_RATIO；纯布局与标签计算。