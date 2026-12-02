## Responsibility
Reconciles declared super-agent endpoint settings, bilingual NLS coverage, and SettingsModal UI behavior.

## Coupled files
`test/super-agent-endpoint-settings.test.tsx`, `webview/src/components/SettingsModal`, `package.json`.

## Contract
Checks manifest keys, NLS coverage, profile/model dropdowns, and writes through `setHostSettings`.

## Invariants
Empty value follows fallback; stale model replies are ignored; missing current options get placeholder entries.