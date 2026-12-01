## Responsibility
QQ 通道工作区切换回归测试；验证根变化重建连接、按新工作区重读配置、根不变不重建。
## Coupled files
使用 ChatPanel、PanelServices、QqSettingsIo、QQBot 凭据键与 vscode 工作区事件桩。
## Contract
仅测试文件；Vitest；adapter 由 qqbotDeps.adapterFactory 注入并记录。
## Invariants
不联网、不 spawn；根变化旧连接 close、新连接建立恰好一次；未运行时打开文件夹自动启动。