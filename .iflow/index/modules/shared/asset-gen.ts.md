## Responsibility
Builds asset-generation prompts and normalizes generated asset text.
## Coupled files
prompts/index.js provides promptKey and renderPrompt; messages module provides AssetKind.
## Contract
Exports buildAssetGenPrompt(kind, name, requirement) and normalizeGeneratedAsset(raw, kind, name).
## Invariants
Generated text is stripped of code fences; frontmatter is checked for kind and name keys; missing frontmatter is added.