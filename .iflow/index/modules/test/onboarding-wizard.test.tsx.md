## Responsibility
Drives the `OnboardingWizard` React component through auth, preset connection and model search flows under jsdom.

## Coupled files
`webview/src/components/OnboardingWizard` — component under test. `webview/src/store` and `webview/src/i18n` are mocked. `shared/messages` supplies `AuthUiState`.

## Contract
Queries inputs and buttons by text and placeholder. Dispatches `saveAuth` messages via the mocked `send`.

## Invariants
Preset connect path sends `saveAuth`. Model search input is located by placeholder `搜索模型…`.
