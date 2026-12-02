## Responsibility
构建用于记忆提取的对话摘录并解析、去重和过滤模型返回的候选记忆事实。

## Coupled files
shared/messages.ts, shared/memory-format.ts, src/memory/files.ts, shared/turn-followup.ts

## Contract
导出 buildExtractionConversation、parseCandidates、normalizeFact 及选项接口。

## Invariants
解析失败降级返回空数组，按归一化文本去重，丢弃置信度低于 minConfidence（默认 0.6）的项。