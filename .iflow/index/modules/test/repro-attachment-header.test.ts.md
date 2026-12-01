## Responsibility
Reproducer for attachment header producer/consumer mismatch in CLI history matching.

## Coupled files
shared/session-state.ts, src/panel/panel.ts.

## Contract
Exercises findCliHistoryCut against English and Chinese attachment headers.

## Invariants
Producer writes English header. Consumer matches legacy Chinese header.