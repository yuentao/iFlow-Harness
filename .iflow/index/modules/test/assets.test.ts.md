## Responsibility
Vitest suite for AssetsService scanning, reading, saving, and deleting assets.

## Coupled files
Coupled to src/assets/service, shared/messages, node:fs, and vitest.

## Contract
Covers command, agent, and skill state, conflicts, and malformed TOML handling.

## Invariants
Uses temporary home and workspace roots; cleans temporary directories after each test.