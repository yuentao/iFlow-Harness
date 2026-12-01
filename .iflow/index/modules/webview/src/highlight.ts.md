## Responsibility
Markdown 围栏代码块高亮，使用 highlight.js `common` 子集。

## Coupled files
依赖 `highlight.js/lib/common`；输出随 marked 解析一起经 DOMPurify 清洗。

## Contract
导出 `escapeHtml` 与 `renderCodeBlock`；未知语言仍输出转义内容并保留 `language-xxx` 类。

## Invariants
高亮抛错时返回 `false`，交回 marked 默认渲染器；配色取自 `--syn-*` 设计令牌。
