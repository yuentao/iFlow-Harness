## Responsibility
围栏代码块语法高亮：基于 highlight.js common 子集产出 marked 的 code 渲染结果。

## Coupled files
本批次摘录未确认引用方文件。

## Contract
导出 escapeHtml 与 renderCodeBlock(text, lang)；未知语言回退为转义文本并保留 language-xxx class；高亮抛错时返回 false。

## Invariants
输出随 markdown 一同经 DOMPurify 净化；配色来自 --syn-* 设计令牌，不引入 hljs 主题 CSS。
