## Responsibility
Sidecar metadata for memory maintenance: per-fact first/last seen timestamps and use counts at `<memoryHome>/memory-maintenance/meta.json`.
## Coupled files
`src/memory/files.ts`, `src/memory/extract.ts`, `src/memory/maintenance.ts`
## Contract
Exports `MAINTENANCE_DIR`, `MAINTENANCE_META_FILE`, `FactMeta`, `MemoryMaintenanceMeta`, `emptyMeta`, `maintenanceDir`, `maintenanceMetaPath`, `factFingerprint`, `loadMeta`, `saveMeta`, `touchFact`, `pruneMeta`.
## Invariants
Fact identity is `sha256(normalizeFact(text))`. Memory files themselves stay byte-identical; metadata lives only in the sidecar.
