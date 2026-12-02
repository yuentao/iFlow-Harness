## Responsibility
QQ remote-control settings: bot bind/unbind, allowed-user access list, remote policy, result detail and QR login.

## Coupled files
`shared/messages` (`QqSettingsUi`, `QqSettingsPatch`, `QqAllowEntry`, `HostToWebview`); `webview/src/i18n`.

## Contract
Exports `QqSettings`, `QqSettingsProps` and UI types `QqRemotePolicy`, `QqResultDetail`, `QrAction`, `QqSettingsValue`.

## Invariants
OpenIDs displayed only masked through `maskQqOpenId`. Unbind asks for confirmation first.