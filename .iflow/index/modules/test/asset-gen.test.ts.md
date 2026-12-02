## Responsibility
Tests `buildAssetGenPrompt` and `normalizeGeneratedAsset` from `shared/asset-gen` for kind-specific prompt contracts and output normalization.

## Coupled files
- `shared/asset-gen.ts`

## Contract
Exercises prompt text for agent/skill/command kinds. Verifies frontmatter injection, fence stripping and name key handling.

## Invariants
Prompt must contain structural names verbatim. Bare prose gets kind frontmatter prepended. Missing agent/skill name key is injected.