## Responsibility
SuperAgentManager 编排 super-agent 任务、权限、重试、看门狗、进度与取消。

## Coupled files
摘录未确认其他文件路径；依赖 shared 与 acp 类型。

## Contract
导出超时常量、权限决策、spawn policy 解析、任务 prompt 构造、失败分类与 SuperAgentManager。

## Invariants
权限决策含 allow_once/allow_always/deny/cancel；进度与文本有长度上限；子 MCP 就绪有轮询与超时。