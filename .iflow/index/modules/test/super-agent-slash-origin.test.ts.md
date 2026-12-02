## Responsibility
验证 slash 回合来源标记只能由宿主置位，模型载荷中的同名字段被丢弃。

## Coupled files

## Contract
构造 SuperAgentHost，设置 currentTurnOriginSlashCommand 后调用 prepareSuperSpec 并断言 spec.originSlashCommand。

## Invariants
宿主回调以最小对象覆写：currentMainSessionId、isDisposed、getServices、log。