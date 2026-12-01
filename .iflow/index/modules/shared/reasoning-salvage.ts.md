## Responsibility
从模型输出中剥离思考块并提取 JSON 候选，提供纯字符串归一化工具。
## Coupled files
无运行时依赖；摘录未列出其他文件级耦合。
## Contract
导出 `stripThinkingBlocks`、`extractJsonCandidate`、`normalizeModelOutput`。
## Invariants
完整思考块被删除；未闭合 opener 丢弃其后内容；JSON 扫描忽略字符串内括号；不依赖 VSCode/Node。