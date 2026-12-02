## Responsibility
Pure curation engine for the `## iFlow Added Memories` section: parse, dedupe, archive and budget facts without VSCode or Node dependencies.

## Coupled files
`shared/memory-format.ts` provides `normalizeFact`, fence tracking and `ARCHIVED_MARKER`. `src/memory/extract.ts` and host memory services consume the plan output.

## Contract
Exports `ManagedFact`, `CurationAction`, `CurationPlan`, `CurateOptions`, `ScheduleState`, `normalizeFactText`, `factFingerprint`, `parseManagedFacts`, `estimateMarkdownTokens`, `planCuration`, `applyCurationPlan`, `shouldRunCuration`, `computeNextPlanAt`.

## Invariants
Markdown parsing is fence-aware. Fingerprints are FNV-1a 64-bit. Text normalization is for duplicate detection only and never written to disk.