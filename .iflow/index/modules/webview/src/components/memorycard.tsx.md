## Responsibility
记忆设置分区；管理全局/项目记忆文件、事实与知识文档。
## Coupled files
- webview/src/components/MemoryQuickAdd.tsx
- webview/src/components/MemoryReviewDialog.tsx
## Contract
导出 `MemorySection`；接收 `onHeader` 等设置头回调。
## Invariants
事实超过 3 条可折叠；编辑保存携带 hash 以检测冲突。