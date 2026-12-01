## Responsibility
Memory file helpers for markers, context files, fact parsing/appending/deletion, atomic writes, path containment.

## Coupled files
- src/memory/maintenance-meta.ts
- src/memory/maintenance-scheduler.ts
- src/memory/service.ts

## Contract
Exports marker/context constants, memoryHome, sha256, fact parse/append/delete, read/stat, writeAtomic, isWithin.

## Invariants
Facts live under MEMORY_MARKER. writeAtomic uses a temp file. isWithin rejects paths outside root.