# shared/reasoning-salvage.ts

## Responsibility
当模型将回答写入推理字段而 content 为空时，清理思考标签并从文本提取 JSON 候选以挽救输出。

## Coupled files
无外部依赖（纯字符串工具，无 VSCode 或 Node 运行时依赖，宿主与 webview 均可复用）。

## Contract
导出 stripThinkingBlocks、extractJsonCandidate、normalizeModelOutput。

## Invariants
未闭合的思考标签块会从起始位置起全部丢弃，避免推理内容泄漏到最终输出；JSON 匹配忽略字符串内部括号。