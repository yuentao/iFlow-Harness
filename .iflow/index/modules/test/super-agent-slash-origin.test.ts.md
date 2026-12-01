## Responsibility
验证 slash 回合来源标记由宿主唯一设置。

## Coupled files
耦合路径未在输入中完整确认。

## Contract
覆盖 prepareSuperSpec 在 currentTurnOriginSlashCommand 为 true/false 时对 originSlashCommand 的处理。

## Invariants
模型载荷中的 originSlashCommand 必须被丢弃。