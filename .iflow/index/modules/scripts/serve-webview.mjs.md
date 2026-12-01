# scripts/serve-webview.mjs

## Responsibility
提供本地静态 HTTP 服务以调试构建后的 webview 前端页面。

## Coupled files
依赖 node:http、node:fs、node:path；调试数据源自 webview/src/store.ts。

## Contract
无导出；接收可选 port 与目录参数，默认端口 8791，服务 index.html。

## Invariants
端口非法或缺少 index.html 时退出；createServer 回调体在节选中截断。