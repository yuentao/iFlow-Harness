## Responsibility
Vitest suite for buildAssetGenPrompt and normalizeGeneratedAsset.

## Coupled files
Coupled to shared/asset-gen and vitest.

## Contract
Checks kind-specific prompts, language rules, fence stripping, and frontmatter normalization.

## Invariants
Agent and skill outputs must include a name key; generated assets exclude markdown fences.