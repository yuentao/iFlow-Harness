## Responsibility
Chinese NLS strings for the VS Code extension manifest and commands.
## Coupled files
`package.json`, `package.nls.json`
## Contract
JSON object keyed by manifest placeholders such as `iflow.displayName` and `command.*`.
## Invariants
Keys must match placeholders used in package.json; English counterpart is package.nls.json.