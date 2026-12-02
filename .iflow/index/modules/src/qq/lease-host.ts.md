## Responsibility
Host adapter binding QQ single-active lease to `globalState` memento; normalizes dirty lease values.

## Coupled files
`shared/qq-lease.ts`

## Contract
Exports `createQqMementoLeaseStore(memento)` returning a `QqLeaseStore` with `get`/`set`.

## Invariants
Pure lease decisions live in `shared/qq-lease.ts`; `set(undefined)` deletes via `memento.update`; no state machine here.
