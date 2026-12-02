## Responsibility
对账 Webview 消息路由表与 WebviewToHost，防止重构新增、删除或搬丢 case。

## Coupled files
`src/panel/panel-routes.ts`、`src/panel/panel.ts`、`shared/messages.ts`

## Contract
用 satisfies/never 断言和运行时数组检查 WEBVIEW_ROUTE_TYPES；逐字提取 panel.ts 的 case 清单比对 90 个路由。

## Invariants
setCodeContext 只属于 HostToWebview，不在 WebviewToHost；消息类型增删改必须显式更新期望清单。