## Responsibility
Host-side manager for user-level commands, subagents and skills.
## Coupled files
Imports vscode, node fs/path, shared asset-toml, messages, skill-scan and memory/files helpers.
## Contract
Exports AssetsServiceOptions and AssetsService; handles scan, read, save and delete asset messages.
## Invariants
Writes are serialized by writeChain; asset names match ASSET_NAME_RE; command scan caps 200 files and depth 8.