## Responsibility
本地静态服务器，用于调试 mock webview 构建产物。

## Coupled files

## Contract
用法 `node scripts/serve-webview.mjs [port] [dir]`；默认端口 8791、默认目录 `webview/dist`；`/` 映射到 `index.html`；响应头 `no-store`。

## Invariants