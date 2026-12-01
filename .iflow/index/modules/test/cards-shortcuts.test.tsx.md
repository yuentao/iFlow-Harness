## Responsibility
Tests keyboard shortcuts and focus behavior in pending cards.
## Coupled files
webview/src/components/ApprovalCard, PendingCards, QuestionCard, shared/messages
## Contract
Dispatches keydown events, checks autofocus, Escape, and button labels.
## Invariants
Uses PendingApprovalUi and PendingQuestionsUi fixtures.