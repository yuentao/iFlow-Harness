## Responsibility
Vitest suite for writeAtomic and atomic replacement retry delays.

## Coupled files
Coupled to src/memory/files, src/acp/models-query, node:fs, and node:child_process.

## Contract
Checks atomic replacement, temp-file naming, retry behavior, and concurrent writes.

## Invariants
Uses a child process to hold files open on Windows; mocks node:fs/promises writeFile.