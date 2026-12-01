## Responsibility
为 webview 构建产物提供本地静态 HTTP 调试服务器。

## Coupled files
webview/src/store.ts 的 createMockHost() 装载 demo 快照。

## Contract
默认端口 8791，默认目录 webview/dist；仅本地只读调试。

## Invariants
响应头 no-store；无鉴权与目录穿越防护，不应对外暴露端口。