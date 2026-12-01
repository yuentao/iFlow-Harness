## Responsibility
Tests `/qq` command parsing, help text, and acknowledgement formatting.
## Coupled files
## Contract
Each subcommand maps to a typed intent; invalid commands return typed error codes.
## Invariants
`task` preserves interior whitespace; help text covers every subcommand.