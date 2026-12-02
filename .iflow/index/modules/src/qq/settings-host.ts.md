## Responsibility
Pure QQ settings layer: reads effective values, coerces patches, ensures bridge secrets behind an injected IO port.

## Coupled files
Type-only imports `QqSettingsPatch`, `QqSettingsUi`, `QqAllowEntryStored`; concrete module specifiers are not in the outline.

## Contract
Exports `readQqSettings`, `applyQqSettingsPatch`, `ensureBridgeSecrets`, `createVscodeQqSettingsIo`, `QQ_SETTING_KEYS`.

## Invariants
Secret values are only read through the IO port; allowlist patches reread effective settings first.