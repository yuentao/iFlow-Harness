## Responsibility
覆盖 Super Agent 看板与实时操作弹窗的渲染交互。
## Coupled files
依赖 SuperAgentBoard、BlockView、Block、SuperSessionUi；具体路径未在摘录中确认。
## Contract
渲染会话行、工具卡片、恢复或驱逐状态、合并确认与多会话列表。
## Invariants
关闭弹窗、展开工具卡、确认合并等交互保持可访问名称；长任务截断可展开。