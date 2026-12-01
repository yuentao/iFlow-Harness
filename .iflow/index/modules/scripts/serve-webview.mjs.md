## Responsibility
本地静态服务器，为 webview/dist 提供 HTTP 调试入口。

## Coupled files
package.json
webview/src/store.ts

## Contract
参数为端口与目录；默认 8791 与 webview/dist；服务 index.html；MIME 表覆盖常见前端资源；响应 no-store。

## Invariants
端口须为 1-65535 整数；目录须含 index.html；仅本地调试，无鉴权与目录穿越防护。