## Responsibility
共享的 webview store mock 工厂：按 `ChatStore` 完整表面（全部 action + 视图）生成默认 mock，供 `vi.mock("../webview/src/store")` 动态 import 使用。

## Coupled files
`webview/src/store`（真实 store 类型来源）、`test/init-index-card-in-flow.test.tsx`（使用方）、`shared/messages`（`SessionState`）。

## Contract
导出 `createStoreMock(overrides?)`、`DEFAULT_HOST_SETTINGS`、类型 `StoreMock`/`StoreMockState`/`UseChatMock` 等；返回对象含 `useChat`、`getState`、`store`、`actions`。

## Invariants
全部 action 为 `vi.fn()`。视图取真实 store 首帧值。`hostSettings`/`state` 做一层深合并。类型从真实 store 纯类型推导，新增成员不同步会在 typecheck 报错。