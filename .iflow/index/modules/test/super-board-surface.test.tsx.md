## Responsibility
jsdom 回归：看板面板结构与时间线轨道布局，覆盖折叠态、视图切换与窄屏表面层断言。

## Coupled files
webview/src/components/SuperAgentBoard.tsx；shared/super-agent.ts

## Contract
mock store 与 i18n；断言 control/panel/timeline 的 data 属性与 aria-label；stubTimelineLayout 固定 viewport 宽度。

## Invariants
时间线图标与标签数量一致；当前步骤带 aria-current="step"；折叠态一行仍能读出阶段文案。