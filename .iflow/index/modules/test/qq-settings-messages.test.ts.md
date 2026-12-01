## Responsibility
校验 shared/messages 的 pickQqSettingsUi 默认值、枚举回退与数字裁剪。

## Coupled files
shared/messages.ts
src/qq/config.ts

## Contract
空或非对象输入返回默认值。非法枚举回退 supervised / standard。数字先取整再裁剪到 RANGES 范围。

## Invariants
默认值与 src/qq/config.ts 的 DEFAULTS 一致。qqConfigAction 与 qqBindCode 不在 HostToWebview。qqSecretsWrite 不在 WebviewToHost。