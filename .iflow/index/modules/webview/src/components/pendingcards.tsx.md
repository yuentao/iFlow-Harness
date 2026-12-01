## Responsibility
Pending approval/question overlay. Shows one card, stacked 8px edges for multiple, and expands to a scrollable list.

## Coupled files
Imports React, lucide-react, shared/messages types, i18n, ui, ApprovalCard, and QuestionCard.

## Contract
Exports PendingCards. Reads pendingApproval and pendingQuestions. Renders ApprovalCard or QuestionCard by kind.

## Invariants
Keeps one stable wrapper per pending kind; visual order uses flex order; at most 3 edges.