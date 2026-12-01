## Responsibility
Tests `buildAssetGenPrompt` and `normalizeGeneratedAsset` from the asset generator.
## Coupled files
`shared/asset-gen`; `test/asset-gen.test.ts`.
## Contract
Uses vitest `describe`, `it`, `expect`; asserts prompt text and normalized frontmatter.
## Invariants
Prompt states kind contract, name, requirement, language rules. Normalizer strips fences and injects agent/skill names.