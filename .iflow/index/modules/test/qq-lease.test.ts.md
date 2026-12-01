## Responsibility
Tests QQ single-active lease helpers and controller behavior.
## Coupled files
Imports shared/qq-lease module; uses Vitest mocks.
## Contract
Covers isSameBot, isLeaseExpired, canRenew, chooseOwner, shouldTakeLease and createQqLeaseController.
## Invariants
Empty appId is not same bot; lease expires after TTL; renewals use injected clock and pid probe.