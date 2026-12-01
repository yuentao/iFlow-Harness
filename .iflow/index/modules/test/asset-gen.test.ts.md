## Responsibility
Tests buildAssetGenPrompt and normalizeGeneratedAsset for kind-specific contracts, fencing, and frontmatter repair.
## Coupled files
Depends on shared asset-generation helpers and vitest.
## Contract
Covers command, skill, and agent prompt text plus normalization of bare prose and wrapped fences.
## Invariants
Prompt includes kind contract and name; normalization preserves frontmatter and injects missing name.