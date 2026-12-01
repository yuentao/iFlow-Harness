## Responsibility
测试 ChatPanel 的 profile 切换对话框、pendingProfileSwitch 与 activateProfile 行为。

## Coupled files
依赖 ChatPanel、PanelServices、pendingProfileSwitch、vscode SecretStorage/Memento。

## Contract
断言切换对话框返回、取消/保留会话、activateProfile、凭据解析与 profile 存储。

## Invariants
使用临时目录与假 vscode context/secrets；覆盖跨面板共享、内核 profile、saveAuth 与 live session。