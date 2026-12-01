## Responsibility
Tests attachment temp-dir naming and stale-directory sweeping under the OS temp root.
## Coupled files
Depends on attachment helpers, Node filesystem/time helpers, and vitest.
## Contract
Backdates session directories and checks removal, preservation, symlink skipping, and missing-root tolerance.
## Invariants
Session ids are sanitized so separators and controls cannot escape the root; sweep never throws.