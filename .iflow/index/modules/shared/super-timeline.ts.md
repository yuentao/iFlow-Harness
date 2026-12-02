## Responsibility
从 `SuperSessionUi` 派生超流体看板时间线节点、进度摘要、几何布局与边缘提示，纯逻辑。

## Coupled files
`shared/super-agent.ts`
`shared/super-status.ts`

## Contract
导出 `SuperTimelineTone`、`SuperTimelineKind`、`SuperTimelineNode`、`SUPER_TODO_DETAIL_SEP`、`superTodoStatusLabel`、`superTodoPriorityLabel`、`deriveSuperTimeline`、`describeSuperTimelineFacts`、`isCriticalTimelineNode`、`SuperTimelineProgress`、`summarizeSuperTimelineProgress`、`SUPER_TIMELINE_NODE_SIZE`、`SUPER_TIMELINE_NODE_PITCH`、`SuperTimelineGeometry`、`estimateSuperTimelineGeometry`、`computeSuperTimelineTranslateX`、`SUPER_TIMELINE_FADE_RATIO`、`superTimelineTrackPadding`、`computeSuperTimelineEdgeHints`、`SuperTimelineFocusLayout`、`layoutSuperTimelineFocus`。

## Invariants
仅依赖有限数值校验 `finiteAt`；无 VS Code 与 IO 依赖。