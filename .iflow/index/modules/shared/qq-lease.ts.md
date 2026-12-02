## Responsibility
Describes cross-window QQ bot single-active lease rules: acquisition, renewal, expiry, release, and PID probing.

## Coupled files
Host adapter is `src/qq/lease-host.ts`; storage is shared `globalState` Memento.

## Contract
Exports lease key/TTL/heartbeat, `QqLease`, store/probe types, predicates, `chooseOwner`, and `createQqLeaseController`.

## Invariants
No CAS: writes are read back to verify owner. Release deletes only the caller's lease; TTL is 15s and heartbeat 5s.