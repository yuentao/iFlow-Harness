## Responsibility
Prompt template for building the `.iflow/index/` project map from a file tree.
## Coupled files
Imported by `prompts/index.ts`; typed by `prompts/md.d.ts`.
## Contract
Requires one JSON object; host writes `manifest.json`; forbids paths outside `.iflow/index/`.
## Invariants
Do not emit `manifest.json`; leave unconfirmed facts out and record gaps in `incomplete`.