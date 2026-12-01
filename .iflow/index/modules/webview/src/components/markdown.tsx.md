## Responsibility
渲染 Markdown；负责代码块复制、Mermaid 懒加载与 HTML 清洗。
## Coupled files
- webview/src/components/MessageList.tsx
## Contract
导出 `copyText`、`MarkdownProps`、`Markdown`；`Markdown` 接收 `text` 与可选 `streamCaret`。
## Invariants
解析结果按文本与版本缓存；Mermaid 按主题与源码缓存，上限 32 项。