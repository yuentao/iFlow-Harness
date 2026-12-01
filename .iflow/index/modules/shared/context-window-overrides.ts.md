## Responsibility
Parses, formats and validates context-window override rows.
## Coupled files
shared/context-window.ts provides normalizeModelId.
## Contract
Exports ContextWindowRow, ContextWindowDraftError, parse/format/validate row helpers, normalizeContextWindowRows.
## Invariants
Rows use model=token format; model ids are normalized; invalid model or window returns draft errors.