## Responsibility
Tests ProfileSwitchCard actions for cancel, stay on current session, and start new session.

## Coupled files
Uses ProfileSwitchCard, the shared store mock, and the i18n mock.

## Contract
Renders a pending profile switch and asserts send and clearPending calls.

## Invariants
Cancel clears the optimistic lock; stay and new session keep it.