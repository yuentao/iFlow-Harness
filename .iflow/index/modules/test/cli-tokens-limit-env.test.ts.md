## Responsibility
Tests CLI token-limit resolution from settings, env, and overrides.
## Coupled files
shared/context-window.js; other token-limit helpers path not shown.
## Contract
Checks profile, top-level, missing, and garbage settings cases.
## Invariants
Saves and restores IFLOW_HOME; parses context-window overrides.