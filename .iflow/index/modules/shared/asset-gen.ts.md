## Responsibility
Builds AI asset-generation prompts and normalizes generated agent, skill, or command files with required frontmatter.

## Coupled files
prompts/index.js; shared/messages.ts; prompts/asset-gen.md; prompts/asset-gen-nouns.md; prompts/asset-gen-contracts.md.

## Contract
Exports buildAssetGenPrompt and normalizeGeneratedAsset; returns loader-valid asset text.

## Invariants
Direct gateway completion only; strips code fences; guarantees per-kind frontmatter; empty answers get stubs.