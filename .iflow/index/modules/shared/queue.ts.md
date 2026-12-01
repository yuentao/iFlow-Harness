## Responsibility
Pure helpers over the pending prompt queue: enqueue, remove, move, peek, shift and clear.

## Coupled files
Uses QueuedPromptUi from ./messages.js.

## Contract
Exports QUEUE_MAX 10, enqueuePrompt, removeQueued, moveQueued, peekQueued, shiftQueued and clearQueue.

## Invariants
Queue length is capped by QUEUE_MAX; moveQueued clamps the target index to list bounds.