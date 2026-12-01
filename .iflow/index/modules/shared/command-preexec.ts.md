## Responsibility
Resolves slash-command preexec files across global and project roots.
## Coupled files
None in excerpt.
## Contract
Exports commandRoots, hasCommandPreexec, parseSlashCommandName, commandFileCandidates, and findCommandPreexec.
## Invariants
Preexec marker matches !{...}; command names must match safe character class.