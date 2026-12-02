## Responsibility
Tests QQ command parsing, subcommand intents, help text, and acknowledgement formatting.

## Coupled files
Imports parseQqCommand, buildQqHelpText, formatAck, and normalizeCommandText from qq-command.

## Contract
Covers every subcommand, task prompt preservation, parse errors, and help coverage.

## Invariants
Task prompts keep internal whitespace and trim only leading and trailing whitespace.