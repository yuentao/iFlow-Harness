## Responsibility
Vitest coverage for CLI-compatible memory file formatting, parsing and safe writes.
## Coupled files
`src/memory/files.js` supplies append/parse/delete/write/containment/hash helpers.
## Contract
Asserts marker creation, bullet normalization, section-scoped parsing/deletion, path containment and atomic writes.
## Invariants
Empty facts leave content unchanged; symlink and outside-root paths must be rejected by containment checks.