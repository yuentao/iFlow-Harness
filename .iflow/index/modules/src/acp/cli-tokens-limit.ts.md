## Responsibility
Resolve CLI and super CLI token limits from settings, profiles, overrides and kernel cache.

## Coupled files
Imports `./models-query.js`; reads kernel settings with `node:fs`.

## Contract
Exports `resolveCliTokensLimit`, `resolveSuperCliTokensLimit`, env builders, cache invalidation, lookup keys and types.

## Invariants
Only positive token limits are accepted; kernel cache is keyed by file mtime and size.