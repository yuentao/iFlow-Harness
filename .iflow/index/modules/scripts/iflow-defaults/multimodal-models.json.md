## Responsibility
Defines multimodal model recognition rules for OpenAI Compatible API mode.
## Coupled files
scripts/vendor-cli.mjs copies scripts/iflow-defaults into vendor defaults.
## Contract
Top-level version, directMultimodal, multimodalModels, multimodalPatterns, nonMultimodalModels, descriptionModelConfig.
## Invariants
Patterns include vision, visual, vl; description model config uses temperature 0.1 and max_tokens 2000.