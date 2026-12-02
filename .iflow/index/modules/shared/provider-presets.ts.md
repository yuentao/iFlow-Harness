## Responsibility
Defines OpenAI-compatible provider onboarding presets and endpoint matching for host and webview.

## Coupled files
Imports `normalizeBaseUrl` from `./url.js`.

## Contract
Exports `ProviderPreset`, `PROVIDER_PRESETS`, and `matchProviderPreset(baseUrl)`.

## Invariants
Pure data with no `vscode` dependency; presets are shortcuts, not a whitelist.