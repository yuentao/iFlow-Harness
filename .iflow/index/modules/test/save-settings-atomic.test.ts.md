## Responsibility
Root-cause guard for vendored CLI non-atomic saveSettings write.

## Coupled files
vendor/iflow-fork/bundle/iflow.js, vendor/iflow-fork/bundle/atomic-settings-write.cjs.

## Contract
Verifies bundle BMi anchor delegates to helper. Tests writeAtomicSync, uniqueTmpPath, isRetryable.

## Invariants
Unique tmp in target directory. Rename-based replace. Retry only EPERM/EACCES/EBUSY. Original error rethrown.