## Responsibility
覆盖 QqService 终态映射与结果分片回传。
## Coupled files
依赖共享夹具 `test/qq-service.fixtures.ts`；使用 QqResultDetail 与 QqService。
## Contract
验证 autoMerge、mergeTask、stopReason、no_outcome 与 resultDetail 分片行为。
## Invariants
未自动合并成功为 needs_review；失败带可读错误；结果按配置分片。