## Responsibility
Tests findCliHistoryCut recognizes agent attachment headers and legacy headers.

## Coupled files
Imports shared/session-state, shared/messages, prompts/index.

## Contract
Vitest suite; checks truncate vs skip for attachment blocks.

## Invariants
Header text alone is not an attachment block; file list required.