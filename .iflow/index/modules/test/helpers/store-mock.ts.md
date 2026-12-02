## Responsibility
提供共享 webview store mock 工厂，按真实 `ChatStore` 的完整 action 与视图表面生成默认 mock。
## Coupled files
依赖真实 `useChat` store 类型、`initialSessionState` 与 `HostSettingsUi` 类型。
## Contract
导出 `createStoreMock`、`DEFAULT_HOST_SETTINGS` 与相关类型；默认 action 为 `vi.fn()`，视图取首帧值。
## Invariants
`overrides` 顶层合并；`hostSettings`/`state` 深合并；`ChatStore` 新增成员会在 typecheck 报错；调用方须在 `vi.mock` 工厂内动态 import。