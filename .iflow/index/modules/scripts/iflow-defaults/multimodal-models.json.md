## Responsibility
多模态模型识别规则配置模板（OpenAI 兼容 API 模式）。列出 directMultimodal 模型名、匹配模式与描述模型配置。

## Coupled files
- `scripts/vendor-cli.mjs`

## Contract
JSON 配置字段：`directMultimodal`、`multimodalModels`、`multimodalPatterns`、`nonMultimodalModels`、`descriptionModel`、`descriptionModelConfig`。版本字段为 `version`。

## Invariants
- 仅作为默认模板存在，实际生效副本由 `scripts/vendor-cli.mjs` 同步到 vendor 目录。