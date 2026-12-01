## Responsibility
验证流式补全在只有 reasoning delta 时报告 empty-content。

## Coupled files
依赖 vitest 与 node:http/net；覆盖 complete 模块。

## Contract
覆盖 parseSseLine、streamChatCompletion；检查 reasoning-only、salvageFromReasoning、JSON 分片。

## Invariants
仅 reasoning delta 时 text 为空且 reason 为 empty-content；启用 salvage 时可从 reasoning 提取 JSON。