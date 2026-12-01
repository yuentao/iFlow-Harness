## Responsibility
覆盖 QQ 设置宿主 IO：读取、补丁应用、secret 确保、工作区遮蔽与配置监听。
## Coupled files
src/qq/config.js；src/qq/settings-host.js；shared/messages.js；test/vscode-stub.js。
## Contract
使用 MemoryIo 与 vscode stub 验证 readQqSettings、applyQqSettingsPatch、ensureBridgeSecrets、createVscodeQqSettingsIo 等。
## Invariants
空白 secret 不写入；补丁按作用域合并；shadowed 覆盖提示可通知；配置更新记录可重置。