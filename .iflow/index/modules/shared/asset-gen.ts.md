## Responsibility
Pure helpers for AI-generated asset text in the asset card.
## Coupled files
prompts/index.js, shared/messages.js
## Contract
Exports buildAssetGenPrompt and normalizeGeneratedAsset; normalizeGeneratedAsset strips fences and ensures frontmatter.
## Invariants
AssetKind and name shape required frontmatter; code fences are removed before validation.