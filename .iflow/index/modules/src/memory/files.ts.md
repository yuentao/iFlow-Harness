# src/memory/files.ts

## Responsibility
Memory file utilities: marker insertion/parsing, hashing, safe reads/stat, atomic writes, path containment, display paths.

## Coupled files
Used by `src/memory/extract.ts`, `src/memory/maintenance-meta.ts`, `src/memory/maintenance-scheduler.ts`.

## Contract
Exports memory marker/context constants, fact append/parse/delete, `sha256`, safe I/O, and path-containment helpers.

## Invariants
Facts live under `MEMORY_MARKER`; parsing skips fenced code. Writes are atomic; `isWithin` resolves real paths.