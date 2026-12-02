## Responsibility
自动提取的记忆候选复核对话框：用户保存前不写入，每行可取消勾选或改作用域。

## Coupled files
- `webview/src/components/ui.tsx`
- `shared/messages.ts`

## Contract
- 导出 `MemoryReviewDialog({ sessionId, candidates, onClose })`。
- 保存发 `applyMemoryCandidates`；未保存关闭发 `dismissMemoryCandidates`。

## Invariants