## Responsibility
管理 super-agent 会话、子任务权限、重试、MCP 就绪等待、取消与残留清理。

## Coupled files
未从摘录确认外部耦合路径。

## Contract
导出超时常量、SuperSpawnPolicy、SuperAgentDeps、SuperAgentManager、buildTaskPrompt 等。

## Invariants
超时常量与进度/文本上限集中定义；失败分类由 classifySuperFailureKind 归一。