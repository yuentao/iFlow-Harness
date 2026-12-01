## Responsibility
待处理动作浮层：单卡底部锚定；多卡堆叠，最新卡完整显示，其余露出 8px 边缘，计数胶囊展开为列表。
## Coupled files
依赖 `webview/src/components/QuestionCard.tsx`。
## Contract
导出 `PendingCards`；输入 `pendingApproval`、`pendingQuestions`；内部维护 `expanded`、到达顺序戳与堆叠布局。
## Invariants
卡片不得因堆叠被卸载；顺序用 flex `order`；埋入卡不响应 ESC（`active` 由父级控制）。