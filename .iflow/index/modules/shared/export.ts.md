## Responsibility
将 transcript 导出为 Markdown 或 JSON 的纯函数。

## Coupled files
依赖 `shared/messages.js` 类型与 `shared/redact.ts`。

## Contract
导出 `unifiedFromOldNew`、`transcriptToMarkdown`、`transcriptToJson`。

## Invariants
导出前对文本做 apiKey 形态脱敏；Markdown 代码围栏会加宽。