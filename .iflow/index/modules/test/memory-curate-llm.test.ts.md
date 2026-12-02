## Responsibility
Vitest coverage for memory-curation prompt building and merge-response parsing.
## Coupled files
`src/memory/curate-llm.js` supplies prompt, parser, action and chunking helpers.
## Contract
Asserts numbered facts, `(none)` placeholder, template validation, JSON fence/array parsing and action generation.
## Invariants
`$&` and `$1` remain literal; malformed or empty merges are rejected or skipped without throwing.