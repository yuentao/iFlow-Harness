## Responsibility
验证宿主侧 QQ 设置读取、补丁应用、密钥保障与 VSCode 作用域桥接。

## Coupled files
依赖 `../src/qq/settings-host.js`、`../src/qq/config.js`、`../shared/messages.js`、`./vscode-stub.js`。

## Contract
覆盖 `readQqSettings`、`applyQqSettingsPatch`、`ensureBridgeSecrets`、`createVscodeQqSettingsIo`、`findShadowedWorkspaceKeys`。

## Invariants
密钥空白视为未设置；非法补丁被拒；写入与读取记录可断言。