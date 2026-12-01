## Responsibility
Pure onboarding preset data for OpenAI-compatible endpoints; shared by host and webview with no vscode dependency.

## Coupled files
Imports normalizeBaseUrl from ./url.js; no other coupling shown in the outline.

## Contract
Exports ProviderPreset, PROVIDER_PRESETS and matchProviderPreset(baseUrl) returning ProviderPreset | null.

## Invariants
Presets only pre-fill base URL, key URL and model chips; users may type any endpoint.