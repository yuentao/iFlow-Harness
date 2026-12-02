## Responsibility
Reconciles declaration and implementation for `iflow.superAgentProfile` / `iflow.superAgentModel`: manifest schema, bilingual NLS placeholders, and SettingsModal UI.

## Coupled files
`package.json`, `package.nls.json`, `package.nls.zh-cn.json`, `webview/src/components/SettingsModal.tsx`, `shared/messages.ts`

## Contract
Reads manifest `contributes.configuration.properties` and both NLS files. Mocks store and `setHostSettings`. Exercises the two kit dropdowns, the API-profile trigger, and the `refreshSuperProfileModels` → `superProfileModels` channel with explicit error display and placeholder option.

## Invariants
Empty string means fallback chain. A current value absent from candidates gets a placeholder option so the dropdown never renders blank. Late replies for a superseded selection are discarded (covered authoritatively in `test/super-profile-models-store.test.ts`).
