## Responsibility
jsdom tests for keyboard shortcuts, focus traps and capped card bodies in `ApprovalCard`, `QuestionCard` and `PendingCards`.

## Coupled files
- `webview/src/components/ApprovalCard.tsx`
- `webview/src/components/PendingCards.tsx`
- `webview/src/components/QuestionCard.tsx`
- `shared/messages.ts`
- `test/helpers/store-mock.ts`

## Contract
Mocks store via `createStoreMock` and i18n. Drives `respondApproval` and question responses. Asserts `[data-autofocus]` and `Escape` handling.

## Invariants
Approval and question bodies cap height before action row. IME key handling and already-handled keys must not trigger shortcuts. Portaled ConfirmDialog lives outside the container.