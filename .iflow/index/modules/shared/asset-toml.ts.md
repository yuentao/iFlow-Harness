## Responsibility
Minimal parser for command TOML description and prompt fields.
## Coupled files
shared/messages.js
## Contract
Exports parseCommandToml returning AssetContentFields with description and prompt.
## Invariants
Not a general TOML parser; keys are line-anchored; raw body remains the editing truth.