## Responsibility
QQBot 宿主编排纯逻辑单测：适配器分流、setEventCallback 接缝、扫码回调映射、凭据存取、内联 QR PNG 渲染。

## Coupled files
shared/messages.ts
src/panel/qqbot-host.ts
src/qq/config.ts
src/qq/adapter/types.ts
src/qq/qqbot/bind.ts

## Contract
不触网、不 spawn、不 import vscode；断言 config.adapter 为 legacy 时仍构造官方 adapter。

## Invariants
QR 载荷须带 QR_DATA_URL_PREFIX；javascript: 载荷经 sanitizeQrLoginMessage 被拒。
