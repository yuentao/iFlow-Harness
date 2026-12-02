## Responsibility
模型输出 salvage 纯函数测试：剥离思考块、提取 JSON 候选、规范化输出。
## Coupled files
`shared/reasoning-salvage.ts`
## Contract
覆盖 stripThinkingBlocks、extractJsonCandidate、normalizeModelOutput。
## Invariants
保留 CRLF 与中文；裸闭合标签不剥离；无块时仅 trim。