## Responsibility
Single home for memory text rules shared by host memory services and the pure curation engine: fence tracking, fact normalization and archived-section appending.

## Coupled files
`shared/memory-curate.ts` re-exports `normalizeFact` as `normalizeFactText`. `src/memory/extract.ts` re-exports this module's `normalizeFact`.

## Contract
Exports `ARCHIVED_MARKER` (`## Archived Memories`), `FENCE_LINE`, `FenceState`, `createFenceState`, `advanceFence`, `normalizeFact`, `appendArchivedSection`.

## Invariants
Zero VSCode / Node dependencies so the webview can load it. A fence closes only on the same character with a marker at least as long as the opener.