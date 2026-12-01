## Responsibility
定义 OpenAI 兼容 API 模式下的多模态模型识别规则模板。

## Coupled files
scripts/vendor-cli.mjs 负责同步该默认配置。

## Contract
提供 directMultimodal、multimodalModels、multimodalPatterns 等字段。

## Invariants
version 为 1；模型名与模式按数组配置。