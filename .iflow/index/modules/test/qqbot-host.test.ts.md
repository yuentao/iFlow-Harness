## Responsibility
QQBot 宿主编排纯逻辑锚点测试：分流、setEventCallback 接缝、扫码回调映射、凭据落盘与 QR PNG 渲染。

## Coupled files
shared/messages.js、src/panel/qqbot-host.js、src/qq/adapter/types.js、src/qq/config.js、src/qq/qqbot/bind.js

## Contract
断言 config.adapter 为 legacy 时仍构造官方 adapter 并接 setEventCallback；覆盖 QR 消息构造、凭据读写与 renderQrPng 输出。

## Invariants
不联网、不 spawn、不 import vscode；假 PNG 用 QR_DATA_URL_PREFIX 拼 base64。