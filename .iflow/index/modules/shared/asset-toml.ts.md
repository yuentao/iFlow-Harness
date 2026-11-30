## Responsibility
Minimal dependency-free parser for CLI command .toml description and prompt fields.
## Coupled files
AssetContentFields type import.
## Contract
Exports parseCommandToml; reads description and triple-quoted prompt; blanks prompt before description scan.
## Invariants
Not a general TOML parser; zod validation stays authoritative; raw body remains editing truth.