## Responsibility
测试 ChatPanel.sendMcpStatus 对 CLI 报告与 broker 状态的合成。
## Coupled files
ChatPanel、McpStatusReport、McpToolView、McpBrokerStatus、McpStatusUi。
## Contract
合并 broker 工具/token 计数、connecting 状态、errorKind 与 broker 变更刷新。
## Invariants
CLI 空 tools 与 blocked 标志由 broker 权威替代；connecting 不视为失败。