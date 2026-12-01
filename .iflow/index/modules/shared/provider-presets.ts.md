## Responsibility
Pure provider presets for OpenAI-compatible endpoints shared by host and webview.
## Coupled files
Uses `normalizeBaseUrl` from a relative URL helper.
## Contract
Exports `ProviderPreset`, `PROVIDER_PRESETS`, `matchProviderPreset`.
## Invariants
Presets pre-fill values only; users may type any endpoint.