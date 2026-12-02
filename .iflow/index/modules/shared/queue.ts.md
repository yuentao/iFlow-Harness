## Responsibility
Pure prompt-queue reducers for the UI projection; queue truth stays in the Extension Host.

## Coupled files
Imports `QueuedPromptUi` type from `./messages.js`.

## Contract
Exports `QUEUE_MAX`, `enqueuePrompt`, `removeQueued`, `moveQueued`, `peekQueued`, `shiftQueued`, `clearQueue`.

## Invariants
Helpers are immutable and return new arrays. Full payloads stay in a host-side map keyed by queue id.