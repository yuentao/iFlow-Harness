## Responsibility
Parses `/qq` commands into intents, normalizing text and stripping leading mentions.
## Coupled files
No coupled repo path confirmed from the provided outline.
## Contract
Exports command intent/error/result types, `normalizeCommandText`, and `parseQqCommand`.
## Invariants
The `/qq` prefix is case-insensitive; subcommands use aliases; errors include the help hint.