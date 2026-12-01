## Responsibility
Tests super-store write tracking and LRU bounds with in-memory fs mock.
## Coupled files
src/panel/super-store.js
## Contract
Covers writeSuperSessionArchive, writeSuperTranscriptSnapshot, superSessionFileName, superSessionsDir, write-tracking sizes.
## Invariants
Cache hit skips write; LRU evicts past bound; mock passes through by default; memory mode only for LRU stress.