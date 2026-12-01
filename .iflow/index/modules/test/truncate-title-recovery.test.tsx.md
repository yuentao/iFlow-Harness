## Responsibility
回归截断文本 title 提示与工具输出恢复出口。
## Coupled files
webview/src/components/ApprovalCard、webview/src/components/Composer、webview/src/components/MemoryCard、webview/src/components/MessageList
## Contract
覆盖 Composer/ApprovalCard/MemoryCard 截断文本带 title；子代理工具输出走 OutputDetails；evicted 工具卡保留查看完整输出。
## Invariants
truncate 与 title 成对出现；只读子代理条目不再裸 pre；载荷释放后仍可复制全部/查看完整输出。