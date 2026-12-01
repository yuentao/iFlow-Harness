## Responsibility
从 reasoning 字段抢救模型答案的纯字符串工具。
## Coupled files
无已确认的仓库路径。
## Contract
导出 `stripThinkingBlocks`、`extractJsonCandidate`、`normalizeModelOutput`。
## Invariants
移除完整思考块；未闭合思考块丢弃到文本末尾；JSON 候选取最后一个平衡容器。