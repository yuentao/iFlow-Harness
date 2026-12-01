## Responsibility
提供 OpenAI 兼容端点的 onboarding 预设与端点匹配。
## Coupled files
依赖同目录模块的 `normalizeBaseUrl`。
## Contract
导出 `ProviderPreset`、`PROVIDER_PRESETS`、`matchProviderPreset`。
## Invariants
预设仅预填 base URL、密钥页、文档页与模型名；不是白名单；匹配基于归一化端点。