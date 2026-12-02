# src/memory/knowledge.ts

## Responsibility
Builds and diffs knowledge sources; generates workspace digest/prompts; maintains managed knowledge index imports.

## Coupled files
Uses `node:path`; writes `.iflow/knowledge/index.md`; managed block markers `MANAGED_START`/`MANAGED_END`.

## Contract
Exports knowledge paths, source build/diff, manifest parsing, managed-block rewrite, and prompt builders.

## Invariants
Imports sit between `MANAGED_START` and `MANAGED_END`. Diffs classify added/modified/deleted; markdown is sanitized.