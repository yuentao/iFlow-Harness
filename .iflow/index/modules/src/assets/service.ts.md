## Responsibility
Host-side manager for CLI user-level assets: custom slash commands, subagent definitions, and skills.
## Coupled files
Import outline references asset-toml, messages, skill-scan, memory files, and vscode; no other changed file confirmed.
## Contract
Exports AssetsServiceOptions and AssetsService. Handles asset scan, content read/save/delete, and state messages.
## Invariants
Asset names match ASSET_NAME_RE. Command scan caps at 200 entries and depth 8. Writes serialize through writeChain.