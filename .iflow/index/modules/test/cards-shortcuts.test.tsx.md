## Responsibility
Tests keyboard shortcuts, focus, IME handling, and capped layouts for approval and question cards.
## Coupled files
Depends on ApprovalCard, PendingCards, QuestionCard, React DOM, store/i18n mocks, and vitest.
## Contract
Renders ApprovalCard, PendingCards, and QuestionCard in jsdom with mocked store and i18n.
## Invariants
Escape key events are handled; handled and IME keys are ignored; autofocus targets remain pinned.