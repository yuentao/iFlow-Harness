## Responsibility
Pure logic for context-window override rows used by iflow.contextWindowOverrides.
## Coupled files
shared/context-window.ts.
## Contract
Parses model=token rows; formats rows; validates model/window; normalizes rows.
## Invariants
Uses normalizeModelId; invalid rows filtered; window value must be numeric.