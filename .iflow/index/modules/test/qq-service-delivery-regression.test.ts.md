## Responsibility
覆盖 QqService 回包可靠性缺口回归：运行中刷新、终态送达、重试、分片指纹与恢复。
## Coupled files
依赖共享夹具 `test/qq-service.fixtures.ts`；通过它使用 QqService 与 QqTask 类型。
## Contract
验证运行中刷新只回进度、终态结果只送一次、失败重试与分片指纹恢复。
## Invariants
运行中刷新不写中间 result；终态回包不重复；同一正文指纹去重。