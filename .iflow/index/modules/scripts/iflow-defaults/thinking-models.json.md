## Responsibility
Defines thinking-model rules and request transformations.
## Coupled files
scripts/vendor-cli.mjs copies scripts/iflow-defaults into vendor defaults.
## Contract
Top-level version and models array with pattern, supportsThinking, thinkingRequest, nonThinkingRequest.
## Invariants
glm patterns support thinking; qwen3.8 patterns set maxThinkingTokens 20000; Claude patterns list low, medium, high.