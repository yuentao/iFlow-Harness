## Responsibility
Single source for super session terminal statuses, aliases, normalization, and terminal checks.
## Coupled files
shared/super-agent.ts and src/qq/wiring.ts re-export this file.
## Contract
Exports SuperStatus, terminal lists, alias map, superStatusKey, normalizeSuperStatus, isTerminalSuperStatus.
## Invariants
Alias normalization feeds terminal checks; original two sites re-export this file.