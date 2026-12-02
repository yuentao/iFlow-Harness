## Responsibility
Parses command .toml files for the asset card's description and triple-quoted prompt fields.

## Coupled files
shared/messages.ts.

## Contract
Exports parseCommandToml(text): AssetContentFields; missing or malformed fields return null.

## Invariants
Minimal parser only; CLI validation authoritative; keys line-anchored; prompt block masked before description scan.