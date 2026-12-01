## Responsibility
主输入组件，处理文本、图片、附件、上下文、命令、技能与发送/停止。
## Coupled files
webview/src/components/ComposerAttachments.tsx
## Contract
导出 Composer、MEMORY_CURATE_COMMAND、isMemoryCurateCommand、isMemoryCurateInvocation；复用 ImageAttachment 类型。
## Invariants
图片最多 4 张且单张不超过 5MB；文件不超过 50MB。