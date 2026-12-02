## Responsibility
Vitest regression suite for QQ outbound recovery when placeholder final answer or throttled progress swallows later content.

## Coupled files
src/qq/service.js, src/qq/store.js, shared/qq-task.js, src/qq/adapter/types.js

## Contract
No exports; drives QqService with MemoryStore and injected time to assert placeholder upgrade and progress backfill.

## Invariants
Real final answer replaces placeholder; throttled progress is backfilled after the min interval.