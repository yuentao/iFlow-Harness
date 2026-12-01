## Responsibility
Provides rmTempDir helper with retry and backoff for Windows temp-dir deletion races.

## Coupled files
No repo-local coupled files.

## Contract
Exports rmTempDir(dir) that retries EBUSY/EPERM/ENOTEMPTY/EEXIST up to 8s.

## Invariants
Throws last error after deadline. Never silently swallows real failures.