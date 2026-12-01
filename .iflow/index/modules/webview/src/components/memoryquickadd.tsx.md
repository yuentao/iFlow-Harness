## Responsibility
“记住这条”快速添加对话框；预填助手文本并写入记忆事实。
## Coupled files
- webview/src/components/MemoryCard.tsx
## Contract
导出 `MemoryQuickAdd`；接收 `request` 与 `onClose`。
## Invariants
`memorySaved` 回执按 `requestId` 匹配；保存超时 15 秒后报错。