## Responsibility
Tests approval and user-question timeout behavior in ChatPanel.
## Coupled files
src/panel/panel.js, src/acp/protocol.js
## Contract
Exercises requestPermissionFromUser and userQuestionsFromAgent timeouts.
## Invariants
APPROVAL_TIMEOUT_MS is 5 minutes; POST_REJECTION_IDLE_MS is 120000.