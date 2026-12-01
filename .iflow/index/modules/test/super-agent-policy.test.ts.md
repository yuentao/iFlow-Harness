## Responsibility
覆盖 Super Agent 权限、审批策略与合并子代理工具限制。
## Coupled files
依赖 SuperAgentManager、AcpClient、PermissionOption、SuperSessionUi；具体路径未在摘录中确认。
## Contract
验证 resolveSpawnPolicy、normalizeDisallowedTools、resolvePermissionResponse、superMergeChildPolicy 等导出。
## Invariants
非法 approval 归一化；deny 拒绝权限；supervised 缺省请求；合并子代理禁用工具集固定。