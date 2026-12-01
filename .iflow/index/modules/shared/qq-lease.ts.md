## Responsibility
Cross-process active-bot lease for the QQ bridge: TTL, heartbeat, expiry and owner-election helpers.

## Coupled files
No imports shown in the provided outline.

## Contract
Exports QQ_LEASE_KEY, TTL/heartbeat constants, createQqLeaseController, isLeaseExpired, shouldTakeLease, canRenew, chooseOwner.

## Invariants
Lease key is iflow.qq.activeLease; TTL is 15000ms and heartbeat 5000ms; PID probe defaults to a globalThis check.