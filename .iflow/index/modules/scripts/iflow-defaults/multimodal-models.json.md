## Responsibility
OpenAI 兼容模式下多模态模型的识别规则配置模板。

## Coupled files
- scripts/vendor-cli.mjs 将 scripts/iflow-defaults 同步到 vendor/iflow-defaults。

## Contract
顶层键：version、directMultimodal、multimodalModels、multimodalPatterns、nonMultimodalModels、descriptionModel、descriptionModelConfig。

## Invariants
version 为 1；multimodalPatterns 为子串模式列表；descriptionModelConfig 含 temperature 0.1 与 max_tokens 2000。