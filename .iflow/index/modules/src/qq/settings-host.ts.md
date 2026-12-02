## Responsibility
QQ 设置的宿主侧读写与补丁应用。合并作用域、检测被遮蔽的工作区覆盖、强制类型转换并生成缺失密钥。

## Coupled files
`src/qq/service.ts`
`src/qq/qqbot/bind.ts`
`src/qq/qqbot/protocol-client.ts`

## Contract
导出 `QQ_SETTING_KEYS` 与 `QqSettingKey`、`QqSettingScopes`、`QqSettingsIo`、`QqSecretStorageLike`、`pickQqSettingValue`、`readEffectiveQqSettings`、`findShadowedWorkspaceKeys`、`createShadowedOverrideNotice`、`readQqSettings`、`applyQqSettingsPatch`、`ensureBridgeSecrets`、`createVscodeQqSettingsIo`。

## Invariants
`QQ_SETTING_KEYS` 是键的唯一来源，白名单外条目被忽略。枚举与整数按 `REMOTE_POLICIES`、`RESULT_DETAILS` 与 `RANGES` 强制转换。secret 经 `QqSecretStorageLike` 读取，缺失时由 `ensureBridgeSecrets` 生成。
