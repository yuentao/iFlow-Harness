## Responsibility
QQ 托管入口的面板编排单测；覆盖官方扫码、凭据写入、adapter 建立、三动作与停止收尾。
## Coupled files
使用 ChatPanel、PanelServices、QqSettingsIo、HostToWebview/WebviewToHost、QQBot 协议与设置桩。
## Contract
仅测试文件；使用 vitest 的 describe/it/expect/vi；不导出运行时代码。
## Invariants
全程注入协议与 adapter；不联网、不 spawn；二维码用固定 PNG 数据。