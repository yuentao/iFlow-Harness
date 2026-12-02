## Responsibility
Pins shared super-agent contracts for waves, diagnostics, and message protocols.

## Coupled files
Uses `shared/super-agent.js`, `shared/super-tool-call.js`, and `shared/messages.js`.

## Contract
Covers wave planning, diagnostic append and truncation, board projection, and persistence round-trip.

## Invariants
Block-level errors reject the whole block; item-level errors drop only that item.