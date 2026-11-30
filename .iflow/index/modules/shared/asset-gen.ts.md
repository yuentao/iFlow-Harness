## Responsibility
Builds AI asset-generation prompts and normalizes generated asset text for the asset card.
## Coupled files
prompts render helpers and AssetKind type (imports).
## Contract
Exports buildAssetGenPrompt and normalizeGeneratedAsset; strips code fences; enforces frontmatter and name key.
## Invariants
Prompt uses promptKey/renderPrompt; generated asset keeps frontmatter with name; helpers are pure.