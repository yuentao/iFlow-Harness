## Responsibility
将 transcript 块导出为 Markdown 或 JSON，并在导出前做凭据脱敏。

## Coupled files
与 `shared/redact.ts` 共用 `redactSecrets`；消息类型来自同目录导入。

## Contract
导出 `unifiedFromOldNew`、`transcriptToMarkdown`、`transcriptToJson`；重导出 `redactSecrets`。

## Invariants
纯函数，无 VSCode 宿主依赖；Markdown 围栏按内容扩宽。