## Responsibility
Resolves context windows and costs from built-in tables, user overrides, profile, and settings.

## Coupled files
shared/messages.ts.

## Contract
Exports default/table constants, normalizeModelId, parsers, resolveContextWindow, resolveCost, estimateCost, and authority helpers.

## Invariants
User overrides outrank profile, settings, and built-in tables; positive token limits only; model ids normalized.