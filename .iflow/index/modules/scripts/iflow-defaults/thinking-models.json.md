## Responsibility
思考模型规则配置模板，定义模型 pattern 与思考/非思考请求参数。

## Coupled files
scripts/vendor-cli.mjs

## Contract
JSON 字段：version、models；模型项含 pattern、supportsThinking、thinkingRequest、nonThinkingRequest、supportedReasoningLevels。

## Invariants
version=1；glm- supportsThinking=true；qwen3.8- maxThinkingTokens=20000；^claude- 支持 low/medium/high。