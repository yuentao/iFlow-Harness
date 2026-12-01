## Responsibility
QQBot 官方路线在面板侧的行为锚点；钉住扫码成功启动官方 service 与 stop 收尾顺序。
## Coupled files
使用 ChatPanel、QqSettingsIo、QqBot 协议/凭据类型、HostToWebview/WebviewToHost 与 vscode 桩。
## Contract
仅测试文件；Vitest；协议、adapter、QR 帧全部注入。
## Invariants
不联网、adapter 不建连；QR 使用固定 PNG；扫码后先确认再 loggedIn。