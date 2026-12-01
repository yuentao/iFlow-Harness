## Responsibility
上下文窗口覆写行的解析、规范化、格式化与行内校验，供 webview 与宿主共用。

## Coupled files
- shared/context-window.ts — normalizeModelId 归一化规则来源。

## Contract
导出 parseContextWindowRow、formatContextWindowRow、validateContextWindowDraft、normalizeContextWindowRows。

## Invariants
模型名小写并去掉最后一个 / 前缀；窗口须为正整数，960K 等带单位写法判无效；无效行返回 null 不抛错。
