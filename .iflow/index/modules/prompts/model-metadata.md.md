## Responsibility
Compiles model metadata (context window, prices, thinking support) from supplied sources and current API ids.

## Coupled files
No repository paths named; consumes templated `{{ids}}` and `{{sources}}` inputs.

## Contract
Returns one JSON object with `models`; each entry has name, optional numeric fields, optional thinking, and source.

## Invariants
Never invent values or convert currency; omit unsupported keys; one entry per model; cap at `{{maxEntries}}`.