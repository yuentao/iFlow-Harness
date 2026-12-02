## Responsibility
jsdom tests of the OnboardingWizard auth, preset connection and model search flow.

## Coupled files
`../webview/src/components/OnboardingWizard`, `../shared/messages`, `../webview/src/store`, `../webview/src/i18n`.

## Contract
Hoisted mocks for `send`, `updateHostSetting`, `beginPending`; helpers `renderWizard(auth)`, `click`, `clickContaining`, `inputAt`, `setInput`, `connectWithPreset`.

## Invariants
Connection with a preset dispatches `saveAuth`; the model search input is found by placeholder `搜索模型…`.
