## Responsibility
Task brief for a delegated child session running in its own CLI process and working directory.

## Coupled files
Loaded as a template by `prompts/index.ts`.

## Contract
Placeholders include `{{title}}`, `{{task}}`, `{{attachments}}`, `{{isolation}}`, `{{retry}}`, plus a host-added wave context block.

## Invariants
Child works only inside its working directory. Listed upstream tasks have already completed successfully.
