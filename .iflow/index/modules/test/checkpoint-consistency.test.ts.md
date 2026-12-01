## Responsibility
Regression tests checkpoint index persistence, GC ordering, transcript serialization, and concurrent write safety.
## Coupled files
Depends on checkpoint and session-persistence services, shared checkpoint/message types, Node filesystem helpers, and vitest.
## Contract
Uses temp storage, prototype spies, and service instances to inspect index files, temp leftovers, and warnings.
## Invariants
Failed index writes skip GC; successful writes persist before GC; concurrent writes use unique temp names and clean up.