## Responsibility
Host-side tests for busy-state locks and failure receipts.

## Coupled files
src/panel/panel.js, src/acp/models-query.js.

## Contract
Seeds ACP session files and drives deleteUserMessage. Spies on store.sendToast and webview routing.

## Invariants
Initializing locks carry a reason. Setting, model, and approval failures emit panel toasts.