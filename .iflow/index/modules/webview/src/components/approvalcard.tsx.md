## Responsibility
渲染工具执行权限审批卡片，按选项类型排序并显示风险分级按钮。
## Coupled files
未在摘录中确认直接耦合的已变更文件。
## Contract
导出 ApprovalCard；接收 PendingApprovalUi；通过 send 回答权限选项。
## Invariants
allow_once 为主操作；allow_always 使用描边并带锁标识。