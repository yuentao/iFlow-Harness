## Responsibility
Normalizes filesystem paths into comparison keys for host path matching.
## Coupled files
No repo file dependencies confirmed; uses the Node path module.
## Contract
Exports `normalizePathKey`; resolves paths, uses `/`, lowercases on Windows.
## Invariants
Return value is for comparison only, not filesystem access.