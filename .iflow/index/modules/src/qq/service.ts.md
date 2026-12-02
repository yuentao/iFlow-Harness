## Responsibility
Coordinates QQ task dispatch, delivery planning, prompt construction, main injection, approvals and retention.

## Coupled files
No coupled source files are confirmed by the bounded outline.

## Contract
Exports service input/result interfaces, `formatQqQuestionNotice`, `buildQqMainPrompt` and `QqTaskAction`.

## Invariants
Delivery, approval, answer and unbind timeouts are constants; tracked sender/progress/idempotency maps are capped.