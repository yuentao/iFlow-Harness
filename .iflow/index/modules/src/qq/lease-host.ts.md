## Responsibility
Host adapter wiring cross-window `globalState` into `QqLeaseStore` for the QQ single-active lease, with dirty-value normalization.

## Coupled files
Imports `vscode` types and `QQ_LEASE_KEY` from `shared/qq-lease.js`; lease decision logic stays outside this file.

## Contract
Exports `createQqMementoLeaseStore(memento: vscode.Memento)`, returning `get()` and `set()` over `QqLease` and `QqLeaseStore`.

## Invariants
Malformed stored values normalize to `undefined`. `set(undefined)` deletes the key via `memento.update`, never unlink-then-write.