## Responsibility
Hosts super-agent dispatch, residue confirmation, archive restore, and auto-turn callbacks.

## Coupled files
Uses `src/panel/super-agent.ts` and `src/panel/super-store.ts` through panel callbacks.

## Contract
Exports `SuperAgentHost`, `dispatchOutcome`, and callback/dispatch result types.

## Invariants
Residue purge and discard require user confirmation before manager calls.