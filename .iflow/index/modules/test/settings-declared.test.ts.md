## Responsibility
Locks declaration structure and bilingual nls consistency for all iflow.* settings.
## Coupled files
Reads package.json, package.nls.json, package.nls.zh-cn.json and src TypeScript files; imports vitest.
## Contract
Snapshots 59 keys in ALL_KEYS; scans getConfiguration reads; checks undeclared, zero-reference, stale allowlist.
## Invariants
New setting requires ALL_KEYS update and both nls bundles; source reads must map to declared keys.