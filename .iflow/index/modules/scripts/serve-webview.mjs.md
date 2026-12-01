## Responsibility
本地静态服务器，服务 webview 构建产物，用作 UI 调试入口。

## Coupled files
- webview/src/store.ts 的 createMockHost 提供 demo 快照。

## Contract
用法 node scripts/serve-webview.mjs [port] [dir]；默认端口 8791，默认目录 webview/dist；按扩展名返回 MIME。

## Invariants
端口须为 1-65535 整数；响应头 no-store；只读、无鉴权、无目录穿越防护，不可对外暴露。