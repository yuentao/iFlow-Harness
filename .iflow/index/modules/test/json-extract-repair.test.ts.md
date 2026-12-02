## Responsibility
Regression suite for repairing malformed internal-LLM JSON envelopes.
## Coupled files
`shared/json-extract.js`
## Contract
Covers truncated strings, open values, Markdown fences, prose, trailing commas and single quotes.
## Invariants
Repairs are reported in order; digObject returns the same recovered value as digObjectDetailed.