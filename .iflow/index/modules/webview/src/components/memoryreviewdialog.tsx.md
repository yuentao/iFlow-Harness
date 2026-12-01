## Responsibility
自动提取记忆候选的审核对话框。用户勾选并调整作用域后保存。关闭时未应用则发送 dismiss。

## Coupled files
摘录未显示同批文件引用。

## Contract
导出 `MemoryReviewDialog`。接收 `sessionId`、`candidates`、`onClose`。发送 `applyMemoryCandidates` 或 `dismissMemoryCandidates`。

## Invariants
默认全选。选中数为 0 时不可保存。作用域可逐行修改。保存后标记已应用。