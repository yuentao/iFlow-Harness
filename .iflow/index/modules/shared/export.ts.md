## Responsibility
transcript 导出（Markdown / JSON）纯函数；导出前对文本再做一次 apiKey 形态的脱敏。

## Coupled files
`shared/messages.ts`
`shared/redact.ts`

## Contract
导出 `unifiedFromOldNew`、`transcriptToMarkdown(args)`、`transcriptToJson(args)`；再导出 `redactSecrets`。

## Invariants
纯函数，不依赖 VSCode host 或 CLI，保证可单测。
Markdown 围栏按内容动态加宽，避免 transcript 内已有 ``` 破坏块。
