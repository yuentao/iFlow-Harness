# prompts/asset-gen.md

## Responsibility
Prompt template instructing generation of an iFlow CLI {{noun}} Markdown asset file.

## Coupled files
None explicitly referenced in provided inputs.

## Contract
Accepts {{noun}}, {{contract}}, {{nameLine}}, {{requirement}}; outputs YAML-frontmatter Markdown only.

## Invariants
Starts and ends with raw file content; preserves keys, name, paths, and identifiers verbatim.