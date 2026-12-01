## Responsibility
Tests super archive persistence, recovery, sanitization and fingerprints.
## Coupled files
src/panel/super-store.js, shared/super-agent.js
## Contract
Covers read/write/delete/list, versioned file, tmp cleanup, legacy load, diagnostics caps, fingerprint stability.
## Invariants
Archive has version+sessions; diagnostics truncated to caps; tmp files cleaned; legacy records load; fingerprints stable.