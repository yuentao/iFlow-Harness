## Responsibility
QQ 设置的宿主侧读写：作用域优先级选择、值强制转换、密钥存取与桥接密钥补全。

## Coupled files

## Contract
导出 QQ_SETTING_KEYS、QqSettingKey、pickQqSettingValue、readEffectiveQqSettings、findShadowedWorkspaceKeys、createShadowedOverrideNotice、readQqSettings、applyQqSettingsPatch、ensureBridgeSecrets、createVscodeQqSettingsIo。

## Invariants
远端策略限 readonly/supervised/trusted，结果详略限 summary/standard/full。patch 只应用 QQ_SETTING_KEYS 内键，其余进 ignored。