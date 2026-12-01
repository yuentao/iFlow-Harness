## Responsibility
QQ 桥接配置的宿主读取、作用域优先级裁剪、值校验归整与密钥补全。

## Coupled files
无（当前摘要未包含完整 import 路径）。

## Contract
导出 readQqSettings、applyQqSettingsPatch、ensureBridgeSecrets、createVscodeQqSettingsIo。

## Invariants
枚举仅认预设值、整数按范围钳制、不合法补丁记入 ignored；检测工作区覆盖提示。