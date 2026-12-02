## Responsibility
“记住这条”快捷添加对话框：预填助手消息文本（可编辑、限长），选作用域后写入记忆。

## Coupled files
- `webview/src/components/ui.tsx`
- `shared/messages.ts`

## Contract
- 导出 `MemoryQuickAdd({ request, onClose })`；`request` 含 `text` 与 `seq`。
- 通过 `appendMemoryFact` 写入，等待 `memorySaved` 回执按 `requestId` 匹配。

## Invariants