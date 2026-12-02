## Responsibility
思考模型规则配置模板。定义支持思考的模型、请求参数改写及推理等级。

## Coupled files
- `scripts/vendor-cli.mjs`

## Contract
JSON 条目含 `pattern`、`supportsThinking`、`thinkingRequest`（`delete`/`set`）、`nonThinkingRequest`、`maxThinkingTokens`、`supportedReasoningLevels`、`setNested`。

## Invariants
- 实际生效副本由 `scripts/vendor-cli.mjs` 同步到 vendor 默认目录。