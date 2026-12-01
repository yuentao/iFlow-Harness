## Responsibility
上下文窗口覆写行的解析、格式化与行内校验纯逻辑。

## Coupled files
`shared/context-window.js`

## Contract
导出 `ContextWindowRow`、`ContextWindowDraftError`、`parseContextWindowRow`、`formatContextWindowRow`、`validateContextWindowDraft`、`normalizeContextWindowRows`。

## Invariants
模型名经 `normalizeModelId` 归一化；窗口值必须为正数；无效行不生效但仍列出供用户删除。