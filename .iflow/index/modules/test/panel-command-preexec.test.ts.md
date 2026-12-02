## Responsibility
Tests slash-command pre-execution lookup (`findCommandPreexec`, `parseSlashCommandName`) and its wiring into `ChatPanel` prompt dispatch.

## Coupled files
`shared/command-preexec.ts`, `src/panel/panel.ts`, `test/vscode-stub.ts`.

## Contract
Lookup walks the given roots with an injected `readFile`; misses and unclosed commands do not expand; the first matching root wins for duplicate names.

## Invariants
Root order is global `commands` then project `.iflow/commands`; `.md` is the default command file extension.
