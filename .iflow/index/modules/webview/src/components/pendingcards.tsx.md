## Responsibility
Renders bottom-anchored pending approval/question overlays. Handles stacked edges, counter expand, and full list mode.

## Coupled files
Imports `./ApprovalCard`, `./QuestionCard`, `./ui`, `../i18n`, `../../../shared/messages`, `lucide-react`.

## Contract
Exports `PendingCards`. Consumes `pendingApproval` and `pendingQuestions`. Keeps one stable wrapper per kind.

## Invariants
Shows at most three stacked edges. Covered cards stay mounted. Stack order uses flex `order`, not DOM reordering.