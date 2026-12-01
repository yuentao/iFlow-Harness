## Responsibility
从 reasoning 字段抢救模型答案：去思考块、提取 JSON 候选并归一输出。
## Coupled files
无仓库内导入；纯字符串工具，可同时用于宿主与 webview bundle。
## Contract
导出 `stripThinkingBlocks`、`extractJsonCandidate`、`normalizeModelOutput`。
## Invariants
不依赖 vscode/Node/运行时；未闭合思考块丢弃到文本末尾；优先取最后一个平衡 JSON 容器。