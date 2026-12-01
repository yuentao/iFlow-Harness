## Responsibility
DOM tests for merging streaming notices and toasts in MessageList.

## Coupled files
Uses React DOM, jsdom, MessageList, session state and toast types.

## Contract
Pins pickStreamingNotice and verifies countdown toast placement while streaming versus idle.

## Invariants
Only one indicator describes a running turn. Rate-limit countdown rides the streaming pill.