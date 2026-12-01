## Responsibility
Prompt template that builds the machine-first `.iflow/index` project map from a file tree and file excerpts.

## Coupled files
Loaded as a template by `prompts/index.ts`.

## Contract
Emits one JSON object with `upsertCards`, `removePaths`, `root`, `symbols`, `deps`, `incomplete`. The host writes `manifest.json`.

## Invariants
Only paths and symbols present in the inputs. Unconfirmed facts go to `incomplete`. No path outside `.iflow/index/`.
