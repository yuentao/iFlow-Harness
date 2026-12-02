# test/qq-settings-messages.test.ts

## Responsibility
pickQqSettingsUi 归一化测试，并断言 HostToWebview / WebviewToHost 联合类型中不存在 qqConfigAction、qqBindCode、qqSecretsWrite 变体。

## Coupled files
`shared/messages.ts`, `vitest.config.ts`

## Contract
非法枚举回退默认值，合法枚举去空白后保留。数字先取整再裁剪到范围。

## Invariants
默认值与 src/qq/config.ts 的 DEFAULTS 一致。数字裁剪口径与 RANGES 一致。
