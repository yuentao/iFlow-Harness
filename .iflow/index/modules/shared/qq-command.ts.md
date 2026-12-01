## Responsibility
Parses `/qq` chat commands into intents, stripping leading @mentions and normalizing command text.

## Coupled files
No imports shown in the provided outline.

## Contract
Exports parseQqCommand(raw) => QqCommandParseResult, normalizeCommandText(text) => string, plus intent and error-code types.

## Invariants
Unknown subcommands fail with the help hint; `/qq help` lists all commands; aliases map through SUBCOMMAND_ALIASES.