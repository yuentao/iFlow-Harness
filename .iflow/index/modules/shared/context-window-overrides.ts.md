## Responsibility
Shared pure logic for parsing, formatting, validating, and normalizing context-window override rows.

## Coupled files
shared/context-window.js.

## Contract
Exports row parse/format/validate/normalize helpers plus ContextWindowRow and ContextWindowDraftError types.

## Invariants
Rows are model=positive-integer tokens; model names normalized via normalizeModelId; invalid rows are not applied.