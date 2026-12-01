## Responsibility
Parses description and prompt fields from command TOML assets.
## Coupled files
No coupled file confirmed from excerpts.
## Contract
Exports parseCommandToml(text) returning AssetContentFields with description and prompt.
## Invariants
Parser is not general TOML; keys are line-anchored; prompt block is blanked before description parsing.