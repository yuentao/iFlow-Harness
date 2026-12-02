## Responsibility
Smoke-renders every SettingsModal tab with a complete shared store mock.
## Coupled files
Imports SettingsModal, i18n, shared/messages, helpers/store-mock, React/ReactDOM, and vitest under jsdom.
## Contract
Activates all 9 tabs; asserts tab buttons, non-empty tabpanel, and superfluid model-list action dispatch.
## Invariants
Store mock must cover full ChatStore surface; missing subscriptions fail during mount or tab switch.