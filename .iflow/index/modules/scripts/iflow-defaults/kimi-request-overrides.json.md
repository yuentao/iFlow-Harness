## Responsibility
Defines versioned request overrides for Kimi model patterns.

## Coupled files
No coupled files confirmed in the provided outline.

## Contract
`version` and `requestOverrides`. Kimi pattern sets sampling values, deletes `thinking`, sets `reasoning_effort` to `max`.

## Invariants
`requestOverrides` entries pair a `pattern` with `set`, `delete`, and `setIfMissing` fields.