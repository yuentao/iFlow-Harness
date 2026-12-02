## Responsibility
Markdown 渲染组件：`marked` 解析、`DOMPurify` 净化、代码块复制按钮、mermaid 图渲染、流式插入光标。

## Coupled files

## Contract
- 导出 `Markdown`（`memo` 包装，含自定义比较器），prop：`text`、`streamCaret`。
- 导出 `copyText(text): Promise<void>` 供复制按钮复用。

## Invariants