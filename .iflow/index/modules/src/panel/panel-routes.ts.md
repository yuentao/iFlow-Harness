# 模块 src/panel/panel-routes.ts

- 路径: src/panel/panel-routes.ts
- 符号数: 5

## Responsibility

- 由源文件 `src/panel/panel-routes.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/messages.js (src/panel/panel-routes.ts:13)

## Contract

### 关键导出

- WEBVIEW_ROUTES | const | export const WEBVIEW_ROUTES = {
- WEBVIEW_ROUTE_TYPES | const | export const WEBVIEW_ROUTE_TYPES = Object.keys(WEBVIEW_ROUTES) as WebviewToHost["type"][];
- WebviewRouteCtx | interface | export interface WebviewRouteCtx {
- WebviewRouteHandler | type | export type WebviewRouteHandler = (
- assertAllWebviewTypesRouted | const | export const assertAllWebviewTypesRouted: MissingRouteTypes extends never ? true : never = true;

### 显著依赖

- ../../shared/messages.js | src/panel/panel-routes.ts:13

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/panel/panel-routes.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
