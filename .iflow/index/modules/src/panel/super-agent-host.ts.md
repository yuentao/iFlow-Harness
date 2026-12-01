# src/panel/super-agent-host.ts

## Responsibility
协调超级代理多会话调度、残留工作区清理确认、归档指纹同步与自动轮次优先级。

## Coupled files
节选未包含导入路径，待补充。

## Contract
导出 SuperAgentHost、SuperAgentHostCallbacks、SuperDispatchResult、dispatchOutcome 等。

## Invariants
以关键状态与归档指纹控制紧急同步，并对残留目录清理与丢弃操作生成确认请求。