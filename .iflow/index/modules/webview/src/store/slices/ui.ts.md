## Responsibility
提供 UI slice：管理 initIndexRunning、editorTheme、headerScrolled、focusMode 与草稿请求。
## Coupled files
webview/src/store/types.ts
## Contract
导出 UiSlice 与 createUiSlice；requestDraft 和 requestMemoryDraft 以递增 seq 触发一次性请求。
## Invariants
clearDraftRequest 与 clearMemoryDraft 仅在 seq 匹配时清空；toggleFocusMode 取反 focusMode。