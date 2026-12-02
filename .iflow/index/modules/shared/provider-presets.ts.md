## Responsibility
Static onboarding presets for OpenAI-compatible endpoints, shared by host and webview.

## Coupled files
Imports `normalizeBaseUrl` from `shared/url.js`. Consumed by webview onboarding UI.

## Contract
Exports `ProviderPreset`, `PROVIDER_PRESETS` (DeepSeek, Moonshot, 智谱, 阿里云百炼, …) and `matchProviderPreset(baseUrl)`.

## Invariants
Presets are a shortcut, not a whitelist; users may type any endpoint. Each preset carries `id`, `label`, `baseUrl`, optional `keyUrl`/`docsUrl`, `models` and a Chinese `note`.