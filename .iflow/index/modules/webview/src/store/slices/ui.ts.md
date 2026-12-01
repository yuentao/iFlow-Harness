## Responsibility
定义 UI 切片 `UiSlice` 与 `createUiSlice`：init 索引运行标志、编辑器主题、头部滚动、专注模式、草稿请求。

## Coupled files
`webview/src/store/types` 提供 `ChatStore` 类型，作为 `StateCreator` 泛型参数。

## Contract
导出 `UiSlice` 接口与 `createUiSlice`；各 setter 通过 `set` 写入状态；`requestDraft` 与 `requestMemoryDraft` 递增 seq 生成一次性请求。

## Invariants
`clearDraftRequest` 与 `clearMemoryDraft` 仅在 seq 匹配时清空；`initIndexRunning` 默认 false，兼容旧宿主与未跑 init 的会话。
