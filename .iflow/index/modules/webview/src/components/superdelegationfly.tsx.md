## Responsibility
One-shot fly animation from a delegation card to the board control.

## Coupled files
- webview/src/components/SuperDirectiveCard.tsx

## Contract
Exports DELEGATION_ORIGIN_ATTR and SuperDelegationFly.

## Invariants
Triggers on new superSessions ids; skips restored; one fly body per batch; portal to body; aria-hidden; timer cleanup.