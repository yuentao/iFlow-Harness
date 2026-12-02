## Responsibility
将对话块与会话状态导出为 Markdown 或 JSON 并执行密钥脱敏。

## Coupled files
依赖 shared/redact.ts 脱敏并引用 messages 类型，透传导出 redactSecrets。

## Contract
导出 unifiedFromOldNew、transcriptToMarkdown、transcriptToJson 与 redactSecrets。

## Invariants
纯函数实现且不依赖 VSCode 宿主；导出前二次脱敏，代码块围栏随内容反引号自适应加宽。