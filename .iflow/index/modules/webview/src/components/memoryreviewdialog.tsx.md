## Responsibility
自动提取记忆候选的复核对话框；用户保存前不写入。
## Coupled files
- webview/src/components/MemoryCard.tsx
## Contract
导出 `MemoryReviewDialog`；接收 `sessionId`、`candidates`、`onClose`。
## Invariants
每行可取消或改 scope；关闭且未应用时发送 `dismissMemoryCandidates`。