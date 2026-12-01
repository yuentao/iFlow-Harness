## Responsibility
- 回归：QqService 命令处理；覆盖 help、未知子命令、status 列表、短 id 匹配、刷新与限流。
## Coupled files
## Contract
- 验证 /qq help、/qq status 最近 5 条按 updatedAt 倒序、短 id 唯一/歧义/未找到。
## Invariants