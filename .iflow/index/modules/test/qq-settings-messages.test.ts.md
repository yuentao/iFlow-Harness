## Responsibility
验证 `pickQqSettingsUi` 的默认值、非法枚举回退与数值裁剪。

## Coupled files
依赖 `../shared/messages.js` 与 `vitest`。

## Contract
覆盖 `qqSettings`、`qqStatus`、`qqPendingUsers`、`qqSettingsPatch`、`qqTaskAction`、`qqConfigAction` 消息类型。

## Invariants
非对象输入按空对象；枚举回退默认；数字取整并夹到允许范围。