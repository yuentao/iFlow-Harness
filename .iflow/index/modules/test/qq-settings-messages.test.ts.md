## Responsibility
验证 pickQqSettingsUi 的默认值、非法枚举回退、枚举裁剪与数字范围裁剪。
## Coupled files
shared/messages.js；src/qq/config.ts。
## Contract
覆盖空输入、非对象输入、非法枚举、合法枚举原样保留、数字取整并裁剪。
## Invariants
默认值含 hasAppSecret=false；remotePolicy 默认 supervised；resultDetail 默认 standard；数字范围与 src/qq/config.ts 同口径。