## Responsibility
Shared memory text rules: fence tracking, fact normalization, archived-section append.
## Coupled files
`shared/memory-curate.ts`, `src/memory/extract.ts`.
## Contract
Exports fence state, `normalizeFact`, `appendArchivedSection`, and archived/fence constants.
## Invariants
Zero VSCode/Node dependencies; normalization is for duplicate detection only; fences close by same char and length.