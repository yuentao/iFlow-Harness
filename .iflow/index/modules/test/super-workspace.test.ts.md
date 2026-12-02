## Responsibility
Tests `SuperAgentManager` workspace resolution, prefetch, and dispatch fallback behavior.

## Coupled files
Uses `src/panel/super-agent.js` and `shared/super-agent.js`.

## Contract
Covers configured and builtin workspaces, invalid settings warnings, prefetch concurrency, and restore.

## Invariants
Invalid default workspace falls back with warning; real mkdir failures surface to the user.