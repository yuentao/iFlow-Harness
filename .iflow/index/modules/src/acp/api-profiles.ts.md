## Responsibility
Reads, writes, deletes, and migrates kernel API profiles in CLI settings.
## Coupled files
src/acp/auth.ts and src/acp/cli-tokens-limit.ts via imports.
## Contract
Exports read/write/delete/migrate profile functions and setKernelActiveProfile.
## Invariants
Trims profile fields; writes settings file; invalidates token-limit cache on writes.