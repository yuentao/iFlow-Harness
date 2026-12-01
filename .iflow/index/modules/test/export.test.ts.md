## Responsibility
测试 `shared/export.js` 的导出、脱敏与 unified diff 生成。
## Coupled files
`shared/export.js`、`shared/messages.js`。
## Contract
覆盖 redactSecrets、unifiedFromOldNew、transcriptToMarkdown、transcriptToJson。
## Invariants
sk-/sk-ant- 密钥替换为 «redacted»；短 token 与普通代码不变；Markdown/JSON 含会话元数据与各 block 类型。