# webview/src/components/PendingCards.tsx

## Responsibility
待处理动作浮层：单卡沿用原底部锚定渲染，两张及以上堆叠时仅最新卡完整可见，其余以 8px 边露出并可展开为列表。

## Coupled files
- `webview/src/components/ApprovalCard.tsx`
- `webview/src/components/QuestionCard.tsx`
- `webview/src/components/ui.tsx`
- `shared/messages.ts`
- `webview/src/i18n.ts`

## Contract
- 导出 `PendingCards({ ... })`。
- 输入来源 `PendingApprovalUi` / `PendingQuestionsUi`。
- 内部 `PendingKind = "approval" | "questions"`，`PendingEntry` 聚合两类待处理项。

## Invariants
