## Responsibility
jsdom 表面回归：看板展开/收起、行按钮、时间线 rail 的节点/标签/aria-current、视口居中滚动、todos 折叠与重测。

## Coupled files
`webview/src/components/SuperAgentBoard.tsx`

## Contract
mock store/i18n；stubTimelineLayout 覆盖 getBoundingClientRect 与 SUPER_TIMELINE_NODE_SIZE/PITCH 常量；断言 data-timeline-* 属性。

## Invariants
rail 的 aria-label 以「当前阶段：」开头；当前节点唯一 aria-current=step；轨道 transform 用 translateX 像素值。