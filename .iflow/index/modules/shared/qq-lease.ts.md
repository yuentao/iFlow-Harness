## Responsibility
Implements a TTL lease for one active QQ bot.
## Coupled files
No coupled file path confirmed in the provided excerpt.
## Contract
Exports lease key, TTL and heartbeat constants, lease helpers, and createQqLeaseController.
## Invariants
Lease TTL is 15s, heartbeat is 5s, and owner checks compare bot identity and PID liveness.