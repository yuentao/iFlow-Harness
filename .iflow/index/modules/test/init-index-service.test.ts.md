## Responsibility
Exercises `runIndexGeneration` full and incremental flows, envelope parsing, card writes, and memory block updates.

## Coupled files
Uses `src/memory/init-index.js`, `shared/init-index.js`, `AGENTS.md`, and index manifest/state files.

## Contract
Covers generation modes, manifest/card writes, `AGENTS.md` managed block, symbols/deps output, and envelope validation.

## Invariants
Incremental reruns avoid rewriting unchanged cards; malformed or drifted cards are replaced; memory pointer block stays stable.