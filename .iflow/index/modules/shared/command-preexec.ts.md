## Responsibility
Recognizes custom-command !{cmd} pre-exec snippets and resolves command files across global and project roots.

## Coupled files
shared/skill-scan.ts.

## Contract
Exports commandRoots, hasCommandPreexec, parseSlashCommandName, commandFileCandidates, findCommandPreexec, and related types.

## Invariants
Project commands shadow global ones; unresolved names stay unblocked; no filesystem access; marker is !{…}.