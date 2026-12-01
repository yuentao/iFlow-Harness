## Responsibility
QQ 设置宿主适配；读取/合并设置、应用 patch、管理 secret storage。
## Coupled files
src/qq/service.ts（服务消费设置）。
## Contract
导出 QQ_SETTING_KEYS、QqSettingKey、pickQqSettingValue、readEffectiveQqSettings、findShadowedWorkspaceKeys、createShadowedOverrideNotice、readQqSettings、applyQqSettingsPatch、ensureBridgeSecrets、createVscodeQqSettingsIo。
## Invariants
仅识别 QQ_SETTING_KEYS；枚举与范围校验；workspace 覆盖产生提示；secret 缺失时生成随机值。