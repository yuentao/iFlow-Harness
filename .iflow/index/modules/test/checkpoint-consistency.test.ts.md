# test/checkpoint-consistency.test.ts

## Responsibility
回归测试 CheckpointService 与 SessionPersistenceService 的索引与转录落盘一致性。

## Coupled files
依赖 src/ 下检查点与会话持久化服务、shared/ 检查点与消息模块及 vitest。

## Contract
以临时目录与 gcSession spy 替代真实 git/VSCode，验证串行链顺序与并发写隔离。

## Invariants
索引写失败必跳过 gc，成功先落盘再 gc；并发写用唯一临时名并在失败时清理，无未捕获拒绝。