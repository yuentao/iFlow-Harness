## Responsibility
Session token usage chip with occupancy bar, breakdown tooltip, and cost.

## Coupled files
Imports `../../../shared/messages`, `../format`, `../i18n`, `../store`.

## Contract
Exports `SessionUsageChip`; internal `useUsage` derives primitive usage fields.

## Invariants
Reads primitives to limit re-renders; missing usage hides; window bar uses fallback label when needed.