## Responsibility
Normalizes paths into comparison keys across platforms.
## Coupled files
No repo-relative imports; uses node:path.
## Contract
Exports normalizePathKey(target), returning resolved forward-slash path, lowercased on Windows.
## Invariants
Returned value is for comparison only, not filesystem access.