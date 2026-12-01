## Responsibility
提供 QqService 测试共享夹具与内存 store，不含用例。
## Coupled files
被本批 7 个 qq-service 测试文件引用；提供 MemoryStore 与 ServiceFixture。
## Contract
导出 makeService、inbound、seedTask、waitFor、summaryChunks、lastTask、startRunningTask 与 MemoryStore。
## Invariants
MemoryStore 按终态+保留期 prune；任务深拷贝存取；不含用例。