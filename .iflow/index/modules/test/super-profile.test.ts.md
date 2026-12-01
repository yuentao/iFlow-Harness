## Responsibility
回归超流体端点/模型解析优先级链与持久化会话往返。
## Coupled files
`shared/super-profile.js`、`shared/super-agent.js`
## Contract
断言 resolveSuperEndpoint/resolveSuperModel/resolveSuperApiSpec 各级指针；toPersistedSuperSession/fromPersistedSuperSession 兼容旧数据。
## Invariants
任务级 profileId 优先于链路指针；缺失/空值按链回退；持久化往返保持字段。