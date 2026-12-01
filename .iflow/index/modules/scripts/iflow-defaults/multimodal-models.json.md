## Responsibility
Lists multimodal model recognition rules for OpenAI-compatible API mode.
## Coupled files
scripts/vendor-cli.mjs
## Contract
JSON config with directMultimodal, multimodalModels, multimodalPatterns, nonMultimodalModels, descriptionModelConfig.
## Invariants
directMultimodal true; list covers Gemini, Claude, o3/o4, GPT, Qwen VL, Kimi K2.5; patterns: vision, visual, vl.