## Responsibility
Reconciles shared constants with package.json declarations and tests swallow helper.

## Coupled files
Imports shared/panel-constants, shared/super-agent, shared/swallow.

## Contract
Vitest suite; reads package.json; checks defaults, min, max, timeouts.

## Invariants
Constants match manifest; swallow logs and never throws.