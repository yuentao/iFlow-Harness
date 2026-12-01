## Responsibility
多模态模型识别规则配置，声明直接多模态模型、匹配模式与非多模态模型。

## Coupled files
scripts/vendor-cli.mjs

## Contract
JSON 字段：version、directMultimodal、multimodalModels、multimodalPatterns、nonMultimodalModels、descriptionModel、descriptionModelConfig。

## Invariants
version=1；directMultimodal=true；descriptionModelConfig.temperature=0.1，max_tokens=2000。