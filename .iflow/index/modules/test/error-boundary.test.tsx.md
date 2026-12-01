## Responsibility
测试 `ErrorBoundary` 的渲染错误回退、日志、重试与 resetKey 自动恢复。
## Coupled files
`webview/src/components/ErrorBoundary`。
## Contract
渲染 fallback，记录 `[iflow] render error`，点击“重试”恢复，resetKey 变化自动重试。
## Invariants
渲染期异常不卸载整棵 React 树；console.error 被静音并单独断言。