## Responsibility
验证 slash 回合来源标记仅由宿主设置。
## Coupled files
依赖 SuperAgentHost 与 SuperAgentHostCallbacks；具体路径未在摘录中确认。
## Contract
prepareSuperSpec 在 currentTurnOriginSlashCommand 为真时写入 originSlashCommand。
## Invariants
模型载荷中的 originSlashCommand 被丢弃；非 slash 回合不带标记。