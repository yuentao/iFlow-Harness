## Responsibility
Markdown 渲染组件。使用 `marked` 解析、`DOMPurify` 清洗、代码高亮、Mermaid 渲染与复制按钮。

## Coupled files
摘录未显示同批文件引用。

## Contract
导出 `Markdown` 与 `copyText`。`MarkdownProps` 含 `text` 和 `streamCaret`。解析结果缓存并节流。Mermaid 懒加载。

## Invariants
输出经 `DOMPurify` 清洗。解析缓存版本 `md-v1`。解析缓存上限 32 条。Mermaid 缓存上限 32 条。