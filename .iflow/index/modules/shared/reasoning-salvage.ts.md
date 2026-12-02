## Responsibility
当供应商把答案写进 reasoning 字段而 content 为空时的纯字符串抢救工具：去思维块、抽 JSON 候选。

## Coupled files
`shared/reasoning-salvage.ts`

## Contract
导出 `stripThinkingBlocks`、`extractJsonCandidate`、`normalizeModelOutput`。

## Invariants
无 VSCode/Node/运行时依赖，宿主与 webview 均可打包。未闭合思维块从开口处丢弃到文末，避免推理泄漏。