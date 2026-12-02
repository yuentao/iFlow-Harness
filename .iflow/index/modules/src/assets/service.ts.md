## Responsibility
管理用户级与项目级斜杠命令、子智能体及技能资产的扫描、读写与删除。

## Coupled files
shared/asset-toml.ts, shared/messages.ts, shared/skill-scan.ts, src/memory/files.ts

## Contract
导出 AssetsServiceOptions 与 AssetsService，处理资产状态同步与增删改消息。

## Invariants
写操作经 writeChain 串行化，写入前校验哈希，命令扫描设数量上限 200 与深度上限 8。