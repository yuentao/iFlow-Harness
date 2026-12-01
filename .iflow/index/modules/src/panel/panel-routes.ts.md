## Responsibility
表驱动 Webview→Host 消息路由，把 wire type 映射到四个域处理器。
## Coupled files
依赖 shared/messages.ts；由 src/panel/panel.ts 注入 WebviewRouteCtx。
## Contract
导出 WebviewRouteCtx、WebviewRouteHandler、WEBVIEW_ROUTES、WEBVIEW_ROUTE_TYPES、assertAllWebviewTypesRouted。
## Invariants
WEBVIEW_ROUTES 键集必须严格等于 WebviewToHost["type"]；漏项或多键编译期报错；不 import vscode。