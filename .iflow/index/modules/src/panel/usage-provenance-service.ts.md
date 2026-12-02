## Responsibility
Resolves usage context, context-window, and cost provenance for the panel.

## Coupled files
Uses shared context-window, model-metadata, session-state, and message contracts.

## Contract
Exports `UsageProvenanceService` and cache/provenance interfaces.

## Invariants
AI provenance stamps stay in memory; no panel import is allowed.