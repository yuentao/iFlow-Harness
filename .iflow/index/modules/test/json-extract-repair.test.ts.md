## Responsibility
Regression tests that digObjectDetailed salvages malformed or truncated internal-LLM JSON replies.

## Coupled files
shared/json-extract.js

## Contract
Repairs truncation-closed, fence-stripped, prose-trimmed, trailing-comma-removed and single-quotes-normalized shapes.

## Invariants
digObject returns the same value as digObjectDetailed for repaired input. Braces inside strings stay intact.