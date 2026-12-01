## Responsibility
OpenAI 兼容端点的 onboarding 预设数据与 baseUrl 匹配。
## Coupled files
`shared/url.js`（导入 `normalizeBaseUrl`）。
## Contract
导出 `ProviderPreset`、`PROVIDER_PRESETS`、`matchProviderPreset(baseUrl)`。
## Invariants
纯数据、无 vscode 依赖；预设只是快捷填充，不是白名单；匹配前归一化端点。