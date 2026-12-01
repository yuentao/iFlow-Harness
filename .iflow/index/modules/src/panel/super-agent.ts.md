## Responsibility
管理 Super Agent 子会话生命周期、权限审批、派生策略、看门狗超时与残留清理。

## Coupled files
大纲未包含导入路径，依赖文件未确认。

## Contract
导出 SuperAgentManager、resolveSpawnPolicy、awaitSuperPermissionDecision 与提示词构建辅助函数。

## Invariants
权限超时 4 分钟，挂起超时 5 分钟，MCP 就绪轮询 120ms，进度输出限 4000 字符。