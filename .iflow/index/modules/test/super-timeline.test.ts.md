## Responsibility
钉住 `shared/super-timeline.ts` 的阶段轨映射：只画真实发生过的阶段，不套固定模板。

## Coupled files
`shared/super-timeline.ts`
`shared/super-agent.js`

## Contract
导入 `deriveSuperTimeline`、`describeSuperTimelineFacts`、`estimateSuperTimelineGeometry`、`computeSuperTimelineTranslateX`、`computeSuperTimelineEdgeHints`、`layoutSuperTimelineFocus`、`isCriticalTimelineNode`、`summarizeSuperTimelineProgress`、`superTimelineTrackPadding` 与 `SUPER_TIMELINE_*`、`SUPER_TODO_DETAIL_SEP` 常量。

## Invariants
节点序列只含真实阶段。失败/取消/完成节点与 `endedAt`、`error` 对应。几何居中与边缘提示随视口与 fade 比例计算。
