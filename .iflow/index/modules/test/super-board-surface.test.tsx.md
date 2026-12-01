## Responsibility
jsdom 回归：看板阶段时间线的布局与可访问语义。
## Coupled files
摘录未列出 import；耦合文件无法确认。
## Contract
断言 data-timeline-* 节点、轨道平移、当前节点居中、视口遮罩与折叠开关。
## Invariants
时间线使用 SUPER_TIMELINE_NODE_SIZE 与 SUPER_TIMELINE_NODE_PITCH；stubTimelineLayout 恢复原始 getBoundingClientRect。