## Responsibility
QQBot 宿主编排纯逻辑测试（M3-C）：分流、回调映射、凭据落盘、QR 渲染。
## Coupled files
`src/panel/qqbot-host.ts`, `src/qq/qqbot/bind.ts`, `src/qq/config.ts`
## Contract
覆盖 createQqChannelDispatch、deliverViaQqBotAdapter、readQqBotCredentials、renderQrPng。
## Invariants
不触网、不 spawn、不 import vscode；任意 adapter 恒走 QQBot。