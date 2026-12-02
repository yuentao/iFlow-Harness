## Responsibility
Produces a comparison key for filesystem paths, never used for filesystem access.

## Coupled files
Imports `node:path`. Used by host residue-cleanup and worktree matching code.

## Contract
Exports `normalizePathKey(target)`: resolves the path, converts separators to `/`, and lowercases on Windows.

## Invariants
Windows case-insensitive normalization prevents the same directory being treated as two different keys.