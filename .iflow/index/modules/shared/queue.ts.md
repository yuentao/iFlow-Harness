## Responsibility
Manages the bounded queued-prompt list for the UI.
## Coupled files
No coupled repo path confirmed from the provided outline.
## Contract
Exports `QUEUE_MAX`, enqueue/remove/move/peek/shift/clear helpers.
## Invariants
Queue maximum is 10; shift returns the head plus rest; clear returns an empty list.