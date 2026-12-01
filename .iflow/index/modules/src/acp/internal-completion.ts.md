## Responsibility
Factory for internal text completions that probes and latches disable-thinking request shapes.

## Coupled files
src/acp/complete.ts, src/acp/models-query.ts

## Contract
Exports createInternalCompletion, InternalCompletion types, and thinking extra-body constants.

## Invariants
Latches winning shape per baseUrl and model; salvageFromReasoning defaults to false.