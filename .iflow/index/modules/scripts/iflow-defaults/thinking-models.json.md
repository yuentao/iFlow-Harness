## Responsibility
Defines thinking-model recognition and request-shaping rules.
## Coupled files
scripts/vendor-cli.mjs
## Contract
JSON config with models entries carrying pattern, supportsThinking, thinkingRequest, nonThinkingRequest, supportedReasoningLevels.
## Invariants
glm- supports thinking; qwen3.8 and Qwen3.8 patterns set maxThinkingTokens 20000; Claude supports low, medium, high.