## Responsibility
验证 slash 回合来源标记由宿主唯一决定，模型载荷同名字段被丢弃。

## Coupled files
`src/panel/super-agent-host.js`。

## Contract
调用 SuperAgentHost.prepareSuperSpec，断言 originSlashCommand 随 currentTurnOriginSlashCommand 置位。

## Invariants
currentTurnOriginSlashCommand 是可信来源；普通任务不得伪造 originSlashCommand。