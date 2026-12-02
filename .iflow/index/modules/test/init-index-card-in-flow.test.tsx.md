## Responsibility
Verifies the init card appears in the message flow near its init turn and that `/init` bubbles are hidden.

## Coupled files
Imports `webview/src/components/MessageList`, `shared/messages`, and `test/helpers/store-mock`.

## Contract
Checks card placement, hidden `/init` bubbles, empty `.cv-block` avoidance, and focusMode bubble retention.

## Invariants
The card follows its init turn; ordinary mode hides `/init` bubbles; focusMode keeps them.