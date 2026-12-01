## Responsibility
Prompt for generating complete iFlow CLI asset files with YAML frontmatter and body.

## Coupled files
prompts/asset-gen-contracts.md, prompts/asset-gen-nouns.md

## Contract
Uses `{{contract}}`, `{{nameLine}}`, and `{{requirement}}`; outputs file content only.

## Invariants
Starts with `---`; preserves keys, names, tools, paths, and identifiers verbatim.