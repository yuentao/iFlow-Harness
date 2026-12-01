## Responsibility
Checks package.json setting declarations, bilingual nls keys, and source read reachability.

## Coupled files
Reads package.json, package.nls.json, package.nls.zh-cn.json; scans src TypeScript files.

## Contract
Asserts all iflow.* settings are declared, nls keys match, and reads are allowlisted.

## Invariants
ALL_KEYS snapshot must match declarations; undeclared or stale reads fail; both nls bundles stay key-aligned.