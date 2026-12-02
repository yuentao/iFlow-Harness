## Responsibility

Review dialog for auto-extracted memory candidates before applying them.

## Coupled files

Imports `../../../shared/messages`, `../store`, `../i18n`, `./ui`, `lucide-react`, and `react`.

## Contract

Exports `MemoryReviewDialog`; takes `sessionId`, `candidates`, and `onClose`; sends apply and dismiss messages.

## Invariants

Nothing is written until save; each row can be unchecked or re-scoped; dismiss only when not applied.