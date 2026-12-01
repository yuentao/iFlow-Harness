## Responsibility
守卫 Webview 到 host 的消息路由等价性与类型穷尽性。
## Coupled files
WEBVIEW_ROUTES、WEBVIEW_ROUTE_TYPES、assertAllWebviewTypesRouted、WebviewToHost、panel.ts。
## Contract
对比路由 key、90 个 case 标签、分域方法与 setCodeContext 排除。
## Invariants
每个 WebviewToHost 类型都被路由；新增或删除消息类型必须更新本测试。