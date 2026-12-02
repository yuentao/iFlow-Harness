## Responsibility
Smoke test rendering `SettingsModal` across all 9 tabs in jsdom using a full-surface `ChatStore` mock from `test/helpers/store-mock`.

## Coupled files
`webview/src/components/SettingsModal.tsx`, `webview/src/i18n.ts`, `webview/src/store.ts`, `shared/messages.ts`, `test/helpers/store-mock.ts`.

## Contract
Activating each tab must not throw; panel exists and is non-empty; super-fluid tab must call its dedicated models-list action. Shims `ResizeObserver`, `scrollIntoView`, `offsetParent`, `IS_REACT_ACT_ENVIRONMENT`.

## Invariants
Catches store members added without mock coverage (e.g. `requestSuperProfileModels`). Test/helpers/store-mock must track the full ChatStore surface.