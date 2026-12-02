## Responsibility
Vitest coverage for memory extraction conversation excerpts and candidate parsing.
## Coupled files
`src/memory/extract.js` supplies conversation, candidate and normalization helpers; `shared/messages.js` types blocks.
## Contract
Asserts tool/system filtering, tail clipping, JSON-fence parsing, field validation and duplicate rejection.
## Invariants
Empty prose yields an empty conversation; short, long, low-confidence and duplicate candidates are dropped.