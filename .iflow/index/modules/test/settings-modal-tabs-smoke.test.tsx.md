## Responsibility
Smoke-renders every SettingsModal tab against a full ChatStore mock.

## Coupled files
Uses SettingsModal, i18n, messages, and the shared store mock.

## Contract
Activates all nine tabs; asserts panel exists and non-empty; checks super-fluid model action call.

## Invariants
Store mock must cover ChatStore surface; missing members fail on mount or tab switch.