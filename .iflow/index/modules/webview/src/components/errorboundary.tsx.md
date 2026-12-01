## Responsibility
渲染错误边界：捕获 render/commit 异常，显示回退 UI，并在 `resetKey` 变化时自动重试。

## Coupled files
引用 `webview/src/components/ui` 与 i18n；使用 `lucide-react` 图标。

## Contract
导出 `ErrorBoundary`；props 含 `children`、`resetKey`、`variant`；`getDerivedStateFromError` 写入 `error`。

## Invariants
同错误重试与日志按 1500ms 节流；`resetKey` 变化触发一次重试；`variant` 支持 page/inline。