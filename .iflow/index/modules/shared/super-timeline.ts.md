## Responsibility
从 `SuperSessionUi` 派生超流体时间线节点、进度与布局几何。

## Coupled files
依赖 `SuperSessionUi` / `SuperTodoUi` 类型；无导入边。

## Contract
导出 `deriveSuperTimeline`、`describeSuperTimelineFacts`、进度/几何/聚焦布局函数。

## Invariants
终态会话冻结 TODO 节点；节点尺寸/间距常量固定；临界节点可识别。