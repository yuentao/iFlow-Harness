## Responsibility
用例覆盖 settings-host：读取设置、应用补丁、secret 兜底与作用域遮蔽提示。

## Coupled files
src/qq/settings-host.ts
src/qq/config.ts
shared/messages.ts
test/vscode-stub.ts

## Contract
readQqSettings、applyQqSettingsPatch、ensureBridgeSecrets、readEffectiveQqSettings、createShadowedOverrideNotice 的返回值与写入记录。

## Invariants
空白 secret 视作未设置。非法补丁返回拒绝结果。遮蔽提示只在 workspace 覆盖 Global 时触发。