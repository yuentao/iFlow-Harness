# test/qq-settings-host.test.ts

## Responsibility
宿主侧 QQ 设置读写测试。覆盖 readQqSettings、applyQqSettingsPatch、ensureBridgeSecrets、createVscodeQqSettingsIo、findShadowedWorkspaceKeys 等。

## Coupled files
`src/qq/settings-host.ts`, `src/qq/config.ts`, `shared/messages.ts`, `test/vscode-stub.ts`

## Contract
MemoryIo 假 IO 记录写入与 secret 读写。断言 patch 拒绝非法枚举与空白值。

## Invariants
默认值与 pickQqSettingsUi 一致。secret 为空白视为未设置。
