## Responsibility
Manages the bounded queued-prompt list for the panel.
## Coupled files
No coupled file path confirmed in the provided excerpt.
## Contract
Exports QUEUE_MAX plus enqueuePrompt, removeQueued, moveQueued, peekQueued, shiftQueued, clearQueue.
## Invariants
Queue length is capped at 10; move clamps to list bounds; shift returns the head and rest.