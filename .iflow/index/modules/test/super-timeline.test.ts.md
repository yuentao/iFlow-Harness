## Responsibility
子会话阶段轨契约测试：仅由真实发生阶段派生节点，并校验几何、聚焦与提示。

## Coupled files
`shared/super-timeline.ts`、`shared/super-agent.ts`。

## Contract
覆盖 `deriveSuperTimeline`、进度摘要、几何换算、边缘提示、聚焦布局与 `isCriticalTimelineNode`。

## Invariants
不生成固定模板阶段；空 todos 不产生虚假进度；失败/取消/完成按状态与时间生成；节点常量参与布局。