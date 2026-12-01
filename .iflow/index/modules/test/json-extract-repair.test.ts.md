## Responsibility
Pins JSON repair shapes digObjectDetailed salvages from malformed LLM replies.

## Coupled files
`shared/json-extract.js`

## Contract
Covers truncation-closed, fence-stripped, prose-trimmed, trailing-comma, single-quote repairs.

## Invariants
Truncated mid-string reply yields ok with repairs; digObject equals digObjectDetailed.value.