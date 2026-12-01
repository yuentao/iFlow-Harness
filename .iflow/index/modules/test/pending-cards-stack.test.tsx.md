## Responsibility
覆盖 PendingCards 组件在审批与提问同时到达时的堆叠、计数与展开交互。

## Coupled files
依赖 PendingCards、PendingApprovalUi、PendingQuestionsUi、store send。

## Contract
使用 jsdom、React createRoot 与 store/i18n mock 渲染组件。

## Invariants
同时到达时仅一个槽位可见且按 order 排序；计数与展开状态一致。