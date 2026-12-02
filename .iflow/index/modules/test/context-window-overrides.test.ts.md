## Responsibility
Tests pure override-row logic in `shared/context-window-overrides.ts`: parse, validate, normalize, format.

## Coupled files
`shared/context-window-overrides.ts`

## Contract
Asserts `parseContextWindowRow` normalizes model names and rejects units/zero/negative; `normalizeContextWindowRows` rewrites parseable rows and keeps broken rows verbatim.

## Invariants
Settings editor and runtime resolver must agree on validity. Unparseable rows are preserved byte-for-byte.
